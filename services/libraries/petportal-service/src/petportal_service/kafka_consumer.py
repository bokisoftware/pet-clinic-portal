import asyncio
import logging
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from enum import StrEnum
from typing import Any, Final, Protocol

from aiokafka import AIOKafkaConsumer

from petportal_service.telemetry import TRACEPARENT, consumed_messages, consumer_span, header_value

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


class MessageProcessor(Protocol):
    async def process(self, raw: bytes | None) -> object: ...


def default_consumer_factory(
    topics: Iterable[str], bootstrap_servers: str, group_id: str
) -> Callable[[], AIOKafkaConsumer]:
    subscribed = tuple(topics)

    def build() -> AIOKafkaConsumer:
        return AIOKafkaConsumer(
            *subscribed,
            bootstrap_servers=bootstrap_servers,
            group_id=group_id,
            enable_auto_commit=False,
            auto_offset_reset="earliest",
            metadata_max_age_ms=METADATA_MAX_AGE_MS,
        )

    return build


def outcome_name(outcome: object) -> str:
    return type(outcome).__name__.lower()


class KafkaProjectionConsumer:
    def __init__(
        self,
        processor: MessageProcessor,
        consumer_factory: Callable[[], Any],
        status: ConsumerStatus,
        max_backoff_seconds: float = MAX_BACKOFF_SECONDS,
    ) -> None:
        self.processor = processor
        self.consumer_factory = consumer_factory
        self.status = status
        self.max_backoff_seconds = max_backoff_seconds

    async def handle(self, message: Any) -> object:
        topic = str(message.topic)
        with consumer_span(topic, header_value(getattr(message, "headers", None), TRACEPARENT)) as span:
            span.set_attribute("messaging.kafka.message.offset", int(getattr(message, "offset", -1)))
            outcome = await self.processor.process(message.value)
            name = outcome_name(outcome)
            span.set_attribute("petportal.outcome", name)
        consumed_messages.add(1, {"messaging.destination.name": topic, "outcome": name})
        return outcome

    async def consume(self, consumer: Any) -> None:
        while True:
            batches = await consumer.getmany(timeout_ms=POLL_TIMEOUT_MS, max_records=MAX_RECORDS_PER_POLL)
            for messages in batches.values():
                for message in messages:
                    await self.handle(message)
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
