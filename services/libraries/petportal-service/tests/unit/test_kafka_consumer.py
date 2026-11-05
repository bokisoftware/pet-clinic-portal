import asyncio
from dataclasses import dataclass, field
from typing import Any

from aiokafka import AIOKafkaConsumer
from opentelemetry.trace import SpanKind

from petportal_service.kafka_consumer import (
    ConsumerState,
    ConsumerStatus,
    KafkaProjectionConsumer,
    default_consumer_factory,
    stop_quietly,
)
from petportal_service.telemetry_testing import InMemoryTelemetry
from tests.helpers import PARENT_SPAN_ID, TRACE_ID, TRACEPARENT


@dataclass
class Message:
    value: bytes | None
    topic: str = "petportal.pets"
    offset: int = 3
    headers: list[tuple[str, bytes]] = field(default_factory=list)


@dataclass
class Applied:
    pass


@dataclass
class Skipped:
    reason: str


class RecordingProcessor:
    def __init__(self) -> None:
        self.seen: list[bytes | None] = []

    async def process(self, raw: bytes | None) -> object:
        self.seen.append(raw)
        return Skipped("empty") if raw is None else Applied()


class FakeConsumer:
    def __init__(self, batches: list[dict[str, list[Message]]], fail_start: bool = False) -> None:
        self.batches = batches
        self.fail_start = fail_start
        self.commits = 0
        self.stopped = False

    async def start(self) -> None:
        if self.fail_start:
            raise ConnectionError("broker down")

    async def getmany(self, timeout_ms: int, max_records: int) -> dict[str, list[Message]]:
        if self.batches:
            return self.batches.pop(0)
        await asyncio.Event().wait()
        return {}

    async def commit(self) -> None:
        self.commits += 1

    async def stop(self) -> None:
        self.stopped = True


def state_of(status: ConsumerStatus) -> ConsumerState:
    return status.state


def consumer_with(
    processor: RecordingProcessor, factory: Any, status: ConsumerStatus
) -> KafkaProjectionConsumer:
    return KafkaProjectionConsumer(processor, factory, status, max_backoff_seconds=0.01)


async def test_handling_span_is_a_child_of_the_traceparent_header(otel: InMemoryTelemetry) -> None:
    processor = RecordingProcessor()
    consumer = consumer_with(processor, lambda: None, ConsumerStatus())
    await consumer.handle(Message(b"{}", headers=[("other", b"x"), ("traceparent", TRACEPARENT.encode())]))
    [span] = otel.spans_named("petportal.pets process")
    assert span.kind is SpanKind.CONSUMER
    assert span.context is not None
    assert span.context.trace_id == TRACE_ID
    assert span.parent is not None
    assert span.parent.span_id == PARENT_SPAN_ID
    assert span.parent.is_remote
    assert span.attributes is not None
    assert span.attributes["messaging.destination.name"] == "petportal.pets"
    assert span.attributes["messaging.kafka.message.offset"] == 3
    assert span.attributes["petportal.outcome"] == "applied"


async def test_messages_without_a_usable_header_start_a_new_trace(otel: InMemoryTelemetry) -> None:
    processor = RecordingProcessor()
    consumer = consumer_with(processor, lambda: None, ConsumerStatus())
    await consumer.handle(Message(None))
    await consumer.handle(Message(b"{}", headers=[("traceparent", b"\xff\xfe")]))
    await consumer.handle(Message(b"{}", headers=[("traceparent", b"garbage")]))
    spans = otel.spans_named("petportal.pets process")
    assert len(spans) == 3
    assert all(span.parent is None for span in spans)
    assert spans[0].attributes is not None
    assert spans[0].attributes["petportal.outcome"] == "skipped"


async def test_run_consumes_commits_and_reconnects(otel: InMemoryTelemetry) -> None:
    processor = RecordingProcessor()
    status = ConsumerStatus()
    ready = asyncio.Event()
    healthy = FakeConsumer([{"partition": [Message(b"a"), Message(b"b")]}])
    consumers = iter([FakeConsumer([], fail_start=True), healthy])
    consumer = consumer_with(processor, lambda: next(consumers), status)
    task = asyncio.create_task(consumer.run(ready))
    await asyncio.sleep(0)
    assert state_of(status) is ConsumerState.WAITING_FOR_DATABASE
    ready.set()
    for _ in range(200):
        if healthy.commits:
            break
        await asyncio.sleep(0.01)
    assert processor.seen == [b"a", b"b"]
    assert state_of(status) is ConsumerState.CONNECTED
    assert status.last_error is None
    task.cancel()
    await asyncio.gather(task, return_exceptions=True)
    assert state_of(status) is ConsumerState.STOPPED
    assert healthy.stopped


async def test_failing_start_is_reported() -> None:
    status = ConsumerStatus()
    ready = asyncio.Event()
    ready.set()
    consumer = consumer_with(RecordingProcessor(), lambda: FakeConsumer([], fail_start=True), status)
    task = asyncio.create_task(consumer.run(ready))
    for _ in range(200):
        if status.last_error:
            break
        await asyncio.sleep(0.005)
    assert status.last_error == "broker down"
    task.cancel()
    await asyncio.gather(task, return_exceptions=True)


async def test_stop_quietly_swallows_errors() -> None:
    class Broken:
        async def stop(self) -> None:
            raise RuntimeError("already closed")

    await stop_quietly(Broken())


async def test_default_factory_builds_manual_commit_consumers() -> None:
    consumer = default_consumer_factory(["a", "b"], "localhost:9092", "group")()
    assert isinstance(consumer, AIOKafkaConsumer)
    assert consumer._enable_auto_commit is False
    assert consumer._subscription.subscription.topics == frozenset({"a", "b"})
    await consumer.stop()
