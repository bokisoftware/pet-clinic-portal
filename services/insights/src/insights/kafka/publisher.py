import asyncio
import logging
from typing import Protocol

from aiokafka import AIOKafkaProducer

from insights.events.builder import encode_event
from petportal_service.envelope import CloudEvent
from petportal_service.telemetry import traceparent_headers

logger = logging.getLogger(__name__)


class PublishError(Exception):
    pass


class EventPublisher(Protocol):
    async def publish(self, topic: str, event: CloudEvent, traceparent: str | None = None) -> None: ...

    async def close(self) -> None: ...


class KafkaEventPublisher:
    def __init__(self, bootstrap_servers: str, send_timeout_seconds: float = 10.0) -> None:
        self.bootstrap_servers = bootstrap_servers
        self.send_timeout_seconds = send_timeout_seconds
        self.producer: AIOKafkaProducer | None = None
        self.lock = asyncio.Lock()

    async def connected_producer(self) -> AIOKafkaProducer:
        async with self.lock:
            if self.producer is not None:
                return self.producer
            producer = AIOKafkaProducer(
                bootstrap_servers=self.bootstrap_servers,
                acks="all",
                enable_idempotence=True,
                request_timeout_ms=int(self.send_timeout_seconds * 1000),
            )
            try:
                await producer.start()
            except Exception:
                await producer.stop()
                raise
            self.producer = producer
            return producer

    async def publish(self, topic: str, event: CloudEvent, traceparent: str | None = None) -> None:
        try:
            producer = await self.connected_producer()
            await asyncio.wait_for(
                producer.send_and_wait(
                    topic,
                    value=encode_event(event),
                    key=event.subject.encode(),
                    headers=traceparent_headers(traceparent),
                ),
                timeout=self.send_timeout_seconds,
            )
        except Exception as error:
            await self.reset()
            raise PublishError(str(error) or type(error).__name__) from error

    async def reset(self) -> None:
        async with self.lock:
            producer, self.producer = self.producer, None
        if producer is not None:
            try:
                await producer.stop()
            except Exception:
                logger.warning("producer stop failed", exc_info=True)

    async def close(self) -> None:
        await self.reset()


class RecordingPublisher:
    def __init__(self, fail: bool = False) -> None:
        self.sent: list[tuple[str, CloudEvent]] = []
        self.traceparents: list[str | None] = []
        self.fail = fail

    async def publish(self, topic: str, event: CloudEvent, traceparent: str | None = None) -> None:
        if self.fail:
            raise PublishError("publishing disabled")
        self.sent.append((topic, event))
        self.traceparents.append(traceparent)

    async def close(self) -> None:
        return None
