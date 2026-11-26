import logging
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

import httpx
from sqlalchemy.ext.asyncio import AsyncEngine

from documents.api.auth import documents_service_token
from documents.clients.upstream import Upstream
from documents.db.bootstrap import MIGRATIONS
from documents.events.types import CONSUMED_TOPICS
from documents.projection.apply import project
from documents.safety import UploadSafety
from documents.safety.check import SafetySettings
from documents.settings import Settings
from petportal_service.app import BackgroundTasks
from petportal_service.clock import Clock, system_clock
from petportal_service.database import Database
from petportal_service.kafka_consumer import (
    ConsumerState,
    ConsumerStatus,
    KafkaProjectionConsumer,
    default_consumer_factory,
)
from petportal_service.projection import EventProcessor

logger = logging.getLogger(__name__)


@dataclass
class RuntimeOverrides:
    clock: Clock | None = None
    consumer_factory: Callable[[], Any] | None = None
    upstream_transport: httpx.AsyncBaseTransport | None = None


class Runtime:
    def __init__(self, settings: Settings, overrides: RuntimeOverrides | None = None) -> None:
        chosen = overrides or RuntimeOverrides()
        self.settings = settings
        self.clock: Clock = chosen.clock or system_clock
        self.database = Database(settings.database_url, MIGRATIONS, settings.database_connect_timeout_seconds)
        self.engine: AsyncEngine = self.database.engine
        self.database_ready = self.database.ready
        self.safety = UploadSafety(
            SafetySettings(
                clamav_host=settings.clamav_host,
                clamav_port=settings.clamav_port,
                timeout_seconds=settings.upload_scan_timeout_seconds,
                explicit_model_path=settings.explicit_model_path,
                explicit_threshold=settings.explicit_threshold,
            )
        )
        secret = settings.jwt_secret.get_secret_value()
        self.upstream = Upstream(
            settings.api_base_url,
            settings.billing_base_url,
            lambda: documents_service_token(secret, int(self.clock().timestamp())),
            settings.upstream_timeout_seconds,
            chosen.upstream_transport,
        )
        self.consumer_status = ConsumerStatus(
            state=ConsumerState.CONNECTING if settings.kafka_enabled else ConsumerState.DISABLED
        )
        self.processor = EventProcessor(self.engine, project, self.clock, self.consumer_status)
        self.consumer = KafkaProjectionConsumer(
            self.processor,
            chosen.consumer_factory
            or default_consumer_factory(CONSUMED_TOPICS, settings.kafka_brokers, settings.kafka_group_id),
            self.consumer_status,
        )
        self.tasks = BackgroundTasks()

    async def start(self) -> None:
        self.tasks.spawn("bootstrap", self.database.bootstrap())
        if self.settings.kafka_enabled:
            self.tasks.spawn("consumer", self.consumer.run(self.database_ready))

    async def database_up(self) -> bool:
        return await self.database.up()

    async def stop(self) -> None:
        await self.tasks.stop()
        if self.settings.kafka_enabled:
            self.consumer_status.state = ConsumerState.STOPPED
        await self.upstream.close()
        await self.database.dispose()
