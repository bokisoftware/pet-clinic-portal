import asyncio
import logging
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, Final

from sqlalchemy.ext.asyncio import AsyncEngine

from insights.db.bootstrap import MIGRATIONS
from insights.events.types import CONSUMED_TOPICS
from insights.kafka.consumer import insight_projection
from insights.kafka.publisher import EventPublisher, KafkaEventPublisher
from insights.llm.client import JsonChatClient, LlmSettings, OpenAiCompatibleClient
from insights.services.detector import InsightDetector
from insights.services.model_registry import ModelRegistry
from insights.services.outbox import OutboxRelay, pending_count
from insights.services.trainer import ModelTrainer, TrainingSchedule
from insights.settings import Settings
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

OUTBOX_CHECK_TIMEOUT_SECONDS: Final = 3.0


@dataclass
class RuntimeOverrides:
    publisher: EventPublisher | None = None
    llm: JsonChatClient | None = None
    clock: Clock | None = None
    consumer_factory: Callable[[], Any] | None = None
    background_relay: bool = True


class Runtime:
    def __init__(self, settings: Settings, overrides: RuntimeOverrides | None = None) -> None:
        chosen = overrides or RuntimeOverrides()
        self.settings = settings
        self.background_relay = chosen.background_relay
        self.clock: Clock = chosen.clock or system_clock
        self.database = Database(settings.database_url, MIGRATIONS, settings.database_connect_timeout_seconds)
        self.engine: AsyncEngine = self.database.engine
        self.database_ready = self.database.ready
        self.registry = ModelRegistry()
        self.publisher: EventPublisher = chosen.publisher or KafkaEventPublisher(
            settings.kafka_bootstrap_servers
        )
        self.llm: JsonChatClient = chosen.llm or OpenAiCompatibleClient(
            LlmSettings(
                base_url=settings.ai_base_url,
                model=settings.ai_chat_model,
                reasoning_effort=settings.ai_reasoning_effort,
                timeout_seconds=settings.ai_timeout_seconds,
                api_key=settings.ai_api_key.get_secret_value(),
                openrouter=settings.ai_openrouter,
            )
        )
        self.consumer_status = ConsumerStatus(
            state=ConsumerState.CONNECTING if settings.kafka_enabled else ConsumerState.DISABLED
        )
        self.detector = InsightDetector(self.registry, self.clock)
        self.relay = OutboxRelay(self.engine, self.publisher, self.clock)
        self.trainer = ModelTrainer(
            self.engine,
            self.registry,
            self.detector,
            self.relay,
            self.clock,
            TrainingSchedule(settings.retrain_interval_seconds, settings.untrained_retry_seconds),
        )
        self.processor = EventProcessor(
            self.engine, insight_projection(self.detector, self.relay), self.clock, self.consumer_status
        )
        self.consumer = KafkaProjectionConsumer(
            self.processor,
            chosen.consumer_factory
            or default_consumer_factory(
                CONSUMED_TOPICS, settings.kafka_bootstrap_servers, settings.kafka_group_id
            ),
            self.consumer_status,
        )
        self.tasks = BackgroundTasks()

    async def start(self) -> None:
        self.tasks.spawn("bootstrap", self.database.bootstrap())
        self.tasks.spawn("trainer", self.trainer.run(self.database_ready))
        if self.background_relay:
            self.tasks.spawn("outbox-relay", self.relay.run(self.database_ready))
        if self.settings.kafka_enabled:
            self.tasks.spawn("consumer", self.consumer.run(self.database_ready))

    async def database_up(self) -> bool:
        return await self.database.up()

    async def outbox_pending(self) -> int | None:
        try:
            async with asyncio.timeout(OUTBOX_CHECK_TIMEOUT_SECONDS), self.engine.connect() as connection:
                return await pending_count(connection)
        except Exception:
            logger.debug("outbox count failed", exc_info=True)
            return None

    async def stop(self) -> None:
        await self.tasks.stop()
        if self.settings.kafka_enabled:
            self.consumer_status.state = ConsumerState.STOPPED
        await self.publisher.close()
        await self.database.dispose()
