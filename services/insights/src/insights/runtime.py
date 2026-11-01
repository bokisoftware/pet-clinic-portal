import asyncio
import contextlib
import logging
from collections.abc import Callable, Coroutine
from dataclasses import dataclass
from typing import Any, Final

import sqlalchemy as sa
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

from insights.clock import Clock, system_clock
from insights.db.bootstrap import ensure_database, run_migrations
from insights.kafka.consumer import (
    ConsumerState,
    ConsumerStatus,
    EventProcessor,
    KafkaProjectionConsumer,
    default_consumer_factory,
)
from insights.kafka.publisher import EventPublisher, KafkaEventPublisher
from insights.llm.client import JsonChatClient, LlmSettings, OpenAiCompatibleClient
from insights.services.detector import InsightDetector
from insights.services.model_registry import ModelRegistry
from insights.services.outbox import OutboxRelay, pending_count
from insights.services.trainer import ModelTrainer, TrainingSchedule
from insights.settings import Settings

logger = logging.getLogger(__name__)

DATABASE_CHECK_TIMEOUT_SECONDS: Final = 3.0
INITIAL_BOOTSTRAP_BACKOFF_SECONDS: Final = 1.0
MAX_BOOTSTRAP_BACKOFF_SECONDS: Final = 30.0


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
        self.engine: AsyncEngine = create_async_engine(
            settings.database_url,
            pool_pre_ping=True,
            connect_args={"connect_timeout": settings.database_connect_timeout_seconds},
        )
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
        self.database_ready = asyncio.Event()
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
        self.consumer = KafkaProjectionConsumer(
            EventProcessor(self.engine, self.detector, self.relay, self.clock, self.consumer_status),
            chosen.consumer_factory
            or default_consumer_factory(settings.kafka_bootstrap_servers, settings.kafka_group_id),
            self.consumer_status,
        )
        self.tasks: list[asyncio.Task[None]] = []

    def spawn(self, name: str, coroutine: Coroutine[Any, Any, None]) -> None:
        self.tasks.append(asyncio.create_task(coroutine, name=name))

    async def start(self) -> None:
        self.spawn("bootstrap", self.bootstrap())
        self.spawn("trainer", self.trainer.run(self.database_ready))
        if self.background_relay:
            self.spawn("outbox-relay", self.relay.run(self.database_ready))
        if self.settings.kafka_enabled:
            self.spawn("consumer", self.consumer.run(self.database_ready))

    async def bootstrap(self) -> None:
        backoff = INITIAL_BOOTSTRAP_BACKOFF_SECONDS
        while True:
            try:
                await asyncio.to_thread(
                    ensure_database,
                    self.settings.database_url,
                    self.settings.database_connect_timeout_seconds,
                )
                await asyncio.to_thread(
                    run_migrations, self.settings.database_url, self.settings.database_connect_timeout_seconds
                )
            except Exception as error:
                logger.warning("database not ready", extra={"error": str(error), "retryInSeconds": backoff})
                await asyncio.sleep(backoff)
                backoff = min(backoff * 2, MAX_BOOTSTRAP_BACKOFF_SECONDS)
                continue
            self.database_ready.set()
            logger.info("database ready")
            return

    async def database_up(self) -> bool:
        if not self.database_ready.is_set():
            return False
        try:
            async with asyncio.timeout(DATABASE_CHECK_TIMEOUT_SECONDS), self.engine.connect() as connection:
                await connection.execute(sa.text("SELECT 1"))
        except Exception:
            logger.debug("database check failed", exc_info=True)
            return False
        return True

    async def outbox_pending(self) -> int | None:
        try:
            async with asyncio.timeout(DATABASE_CHECK_TIMEOUT_SECONDS), self.engine.connect() as connection:
                return await pending_count(connection)
        except Exception:
            logger.debug("outbox count failed", exc_info=True)
            return None

    async def stop(self) -> None:
        for task in self.tasks:
            task.cancel()
        for task in self.tasks:
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await task
        self.tasks.clear()
        if self.settings.kafka_enabled:
            self.consumer_status.state = ConsumerState.STOPPED
        await self.publisher.close()
        await self.engine.dispose()
