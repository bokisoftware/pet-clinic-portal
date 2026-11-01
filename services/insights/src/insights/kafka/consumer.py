import asyncio
import logging
from collections.abc import Callable
from dataclasses import dataclass
from enum import StrEnum
from typing import Any, Final

from aiokafka import AIOKafkaConsumer
from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncEngine

from insights.clock import Clock
from insights.events.envelope import parse_envelope
from insights.events.types import CONSUMED_TOPICS
from insights.projection.apply import Duplicate, ProjectionOutcome, Skipped, apply_event
from insights.services.detector import InsightDetector
from insights.services.outbox import OutboxRelay

logger = logging.getLogger(__name__)

POLL_TIMEOUT_MS: Final = 1000
MAX_RECORDS_PER_POLL: Final = 200
METADATA_MAX_AGE_MS: Final = 30_000
INITIAL_BACKOFF_SECONDS: Final = 1.0
MAX_BACKOFF_SECONDS: Final = 30.0


class ConsumerState(StrEnum):
    DISABLED = "disabled"
    WAITING_FOR_DATABASE = "waiting_for_database"
    CONNECTING = "connecting"
    CONNECTED = "connected"
    RECONNECTING = "reconnecting"
    STOPPED = "stopped"


@dataclass
class ConsumerStatus:
    state: ConsumerState = ConsumerState.CONNECTING
    last_error: str | None = None
    processed: int = 0
    skipped: int = 0
    duplicates: int = 0


def default_consumer_factory(bootstrap_servers: str, group_id: str) -> Callable[[], Any]:
    def build() -> AIOKafkaConsumer:
        return AIOKafkaConsumer(
            *CONSUMED_TOPICS,
            bootstrap_servers=bootstrap_servers,
            group_id=group_id,
            enable_auto_commit=False,
            auto_offset_reset="earliest",
            metadata_max_age_ms=METADATA_MAX_AGE_MS,
        )

    return build


class EventProcessor:
    def __init__(
        self,
        engine: AsyncEngine,
        detector: InsightDetector,
        relay: OutboxRelay,
        clock: Clock,
        status: ConsumerStatus,
    ) -> None:
        self.engine = engine
        self.detector = detector
        self.relay = relay
        self.clock = clock
        self.status = status

    async def process(self, raw: bytes | None) -> ProjectionOutcome:
        if raw is None:
            self.status.skipped += 1
            return Skipped(reason="empty message")
        try:
            event = parse_envelope(raw)
        except ValidationError as error:
            logger.warning("message is not a CloudEvent", extra={"errors": error.errors(include_url=False)})
            self.status.skipped += 1
            return Skipped(reason="not a CloudEvent")
        async with self.engine.begin() as connection:
            outcome = await apply_event(connection, event, self.clock())
            enqueued = await self.detector.handle(connection, outcome)
        if isinstance(outcome, Skipped):
            self.status.skipped += 1
        elif isinstance(outcome, Duplicate):
            self.status.duplicates += 1
        else:
            self.status.processed += 1
        if enqueued:
            self.relay.notify()
        return outcome


class KafkaProjectionConsumer:
    def __init__(
        self,
        processor: EventProcessor,
        consumer_factory: Callable[[], Any],
        status: ConsumerStatus,
        max_backoff_seconds: float = MAX_BACKOFF_SECONDS,
    ) -> None:
        self.processor = processor
        self.consumer_factory = consumer_factory
        self.status = status
        self.max_backoff_seconds = max_backoff_seconds

    async def consume(self, consumer: Any) -> None:
        while True:
            batches = await consumer.getmany(timeout_ms=POLL_TIMEOUT_MS, max_records=MAX_RECORDS_PER_POLL)
            for messages in batches.values():
                for message in messages:
                    await self.processor.process(message.value)
            if batches:
                await consumer.commit()

    async def run(self, database_ready: asyncio.Event) -> None:
        self.status.state = ConsumerState.WAITING_FOR_DATABASE
        await database_ready.wait()
        backoff = INITIAL_BACKOFF_SECONDS
        while True:
            self.status.state = ConsumerState.CONNECTING
            consumer = self.consumer_factory()
            try:
                await consumer.start()
                self.status.state = ConsumerState.CONNECTED
                self.status.last_error = None
                backoff = INITIAL_BACKOFF_SECONDS
                await self.consume(consumer)
            except asyncio.CancelledError:
                self.status.state = ConsumerState.STOPPED
                raise
            except Exception as error:
                self.status.state = ConsumerState.RECONNECTING
                self.status.last_error = str(error) or type(error).__name__
                logger.warning("kafka consumer error", extra={"error": self.status.last_error})
            finally:
                await stop_quietly(consumer)
            await asyncio.sleep(backoff)
            backoff = min(backoff * 2, self.max_backoff_seconds)


async def stop_quietly(consumer: Any) -> None:
    try:
        await consumer.stop()
    except Exception:
        logger.debug("consumer stop failed", exc_info=True)
