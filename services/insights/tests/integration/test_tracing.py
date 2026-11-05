import json
from dataclasses import dataclass, field
from datetime import timedelta
from uuid import uuid4

import sqlalchemy as sa
from opentelemetry.trace import SpanKind

from insights.db.tables import insight_outbox
from insights.events.types import RECORDS_TOPIC
from petportal_service.telemetry_testing import InMemoryTelemetry
from tests.factories import INCOMING_SPAN_ID, INCOMING_TRACE_ID, INCOMING_TRACEPARENT, NOW, weight_event
from tests.integration.conftest import ApiHarness


@dataclass
class Message:
    value: bytes
    headers: list[tuple[str, bytes]] = field(default_factory=list)
    topic: str = RECORDS_TOPIC
    offset: int = 0


def anomalous_weights() -> list[bytes]:
    pet_id = uuid4()
    kilos = [20.0, 20.1, 20.0, 20.2, 23.0]
    last_at = NOW - timedelta(days=2)
    return [
        json.dumps(weight_event(pet_id, kg, last_at - timedelta(days=30 * (len(kilos) - 1 - index)))).encode()
        for index, kg in enumerate(kilos)
    ]


async def stored_traceparents(api: ApiHarness) -> list[str | None]:
    async with api.runtime.engine.connect() as connection:
        rows = await connection.execute(sa.select(insight_outbox.c.traceparent))
        return [row.traceparent for row in rows]


async def test_insight_events_continue_the_trace_of_the_event_that_caused_them(
    api: ApiHarness, otel: InMemoryTelemetry
) -> None:
    *earlier, last = anomalous_weights()
    for raw in earlier:
        await api.runtime.consumer.handle(Message(raw))
    await api.runtime.consumer.handle(Message(last, headers=[("traceparent", INCOMING_TRACEPARENT.encode())]))
    [handling] = [
        span
        for span in otel.spans_named(f"{RECORDS_TOPIC} process")
        if span.context is not None and span.context.trace_id == INCOMING_TRACE_ID
    ]
    assert handling.kind is SpanKind.CONSUMER
    assert handling.parent is not None
    assert handling.parent.span_id == INCOMING_SPAN_ID
    assert handling.context is not None
    expected_prefix = f"00-{INCOMING_TRACE_ID:032x}-{handling.context.span_id:016x}-"
    [stored] = await stored_traceparents(api)
    assert stored is not None
    assert stored.startswith(expected_prefix)
    await api.flush()
    assert api.publisher.traceparents == [stored]
    database_spans = [
        span
        for span in otel.finished_spans()
        if span.kind is SpanKind.CLIENT
        and span.context is not None
        and span.context.trace_id == INCOMING_TRACE_ID
    ]
    assert database_spans


async def test_retraining_starts_its_own_trace(api: ApiHarness, otel: InMemoryTelemetry) -> None:
    await api.runtime.trainer.train_once()
    [retrain] = otel.spans_named("insights retrain")
    assert retrain.parent is None
