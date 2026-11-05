import asyncio
import json
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import pytest
from aiokafka import AIOKafkaConsumer, AIOKafkaProducer
from aiokafka.admin import AIOKafkaAdminClient, NewTopic
from jsonschema import Draft202012Validator, FormatChecker
from sqlalchemy.ext.asyncio import AsyncEngine
from testcontainers.kafka import KafkaContainer

from insights.application import create_app
from insights.db.repository import appointment_by_id, pet_weights
from insights.events.types import APPOINTMENTS_TOPIC, INSIGHTS_TOPIC, RECORDS_TOPIC, WEIGHT_ANOMALY_TYPE
from petportal_service.kafka_consumer import ConsumerState
from petportal_service.telemetry import TRACEPARENT, header_value, traceparent_headers
from petportal_service.telemetry_testing import InMemoryTelemetry
from tests.factories import (
    CONTRACTS_DIR,
    INCOMING_SPAN_ID,
    INCOMING_TRACE_ID,
    INCOMING_TRACEPARENT,
    appointment,
    appointment_event,
    bearer,
    weight_event,
)
from tests.integration.conftest import settings_for

KAFKA_IMAGE = "confluentinc/cp-kafka:7.6.0"


@pytest.fixture(scope="module")
def kafka_bootstrap() -> Iterator[str]:
    with KafkaContainer(KAFKA_IMAGE).with_kraft() as container:
        yield container.get_bootstrap_server()


async def create_topics(bootstrap: str) -> None:
    admin = AIOKafkaAdminClient(bootstrap_servers=bootstrap)
    await admin.start()
    try:
        await admin.create_topics(
            [
                NewTopic(name, num_partitions=1, replication_factor=1)
                for name in (APPOINTMENTS_TOPIC, RECORDS_TOPIC, INSIGHTS_TOPIC)
            ]
        )
    finally:
        await admin.close()


async def produce(
    bootstrap: str, messages: list[tuple[str, dict[str, Any]]], last_traceparent: str | None = None
) -> None:
    producer = AIOKafkaProducer(bootstrap_servers=bootstrap)
    await producer.start()
    try:
        for index, (topic, event) in enumerate(messages):
            headers = traceparent_headers(last_traceparent) if index == len(messages) - 1 else None
            await producer.send_and_wait(
                topic, json.dumps(event).encode(), key=event["subject"].encode(), headers=headers
            )
        await producer.send_and_wait(APPOINTMENTS_TOPIC, b"not json", key=b"poison")
    finally:
        await producer.stop()


async def first_insight(bootstrap: str, timeout: float) -> tuple[dict[str, Any], str | None]:
    consumer = AIOKafkaConsumer(
        INSIGHTS_TOPIC, bootstrap_servers=bootstrap, auto_offset_reset="earliest", group_id=None
    )
    await consumer.start()
    try:
        async with asyncio.timeout(timeout):
            message = await consumer.getone()
    finally:
        await consumer.stop()
    assert message.value is not None
    decoded: dict[str, Any] = json.loads(message.value)
    assert message.key == decoded["subject"].encode()
    return decoded, header_value(message.headers, TRACEPARENT)


async def test_events_flow_from_kafka_into_the_projection_and_out_as_insights(
    engine: AsyncEngine, database_url: str, kafka_bootstrap: str, otel: InMemoryTelemetry
) -> None:
    now = datetime.now(UTC)
    record = appointment(starts_at=now + timedelta(days=3), status="confirmed")
    pet_id = record.pet_id
    kilos = [20.0, 20.1, 20.0, 20.2, 23.5]
    weights = [
        weight_event(pet_id, kg, now - timedelta(days=1) - timedelta(days=30 * (len(kilos) - 1 - index)))
        for index, kg in enumerate(kilos)
    ]
    await create_topics(kafka_bootstrap)
    await produce(
        kafka_bootstrap,
        [
            (APPOINTMENTS_TOPIC, appointment_event(record, time=now - timedelta(days=1))),
            *((RECORDS_TOPIC, w) for w in weights),
        ],
        last_traceparent=INCOMING_TRACEPARENT,
    )
    app = create_app(settings_for(database_url, kafka_enabled=True, kafka_bootstrap_servers=kafka_bootstrap))
    async with app.router.lifespan_context(app):
        runtime = app.state.runtime
        insight, insight_traceparent = await first_insight(kafka_bootstrap, timeout=90)
        async with asyncio.timeout(30):
            while True:
                async with engine.connect() as connection:
                    stored = await appointment_by_id(connection, record.appointment_id)
                    stored_weights = await pet_weights(connection, pet_id)
                if stored is not None and runtime.consumer_status.skipped >= 1:
                    break
                await asyncio.sleep(0.1)
        assert stored.status == "confirmed"
        assert [row.kg for row in stored_weights] == kilos
        assert runtime.consumer_status.state == ConsumerState.CONNECTED
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://insights.test") as client:
            health = (await client.get("/health")).json()
            trend = (
                await client.get(f"/api/insights/pets/{pet_id}/weight-trend", headers=bearer("vet"))
            ).json()
    assert health["status"] == "ok"
    assert health["kafka"]["state"] == "connected"
    assert trend["anomaly"] is True
    [handling] = [
        span
        for span in otel.spans_named(f"{RECORDS_TOPIC} process")
        if span.context is not None and span.context.trace_id == INCOMING_TRACE_ID
    ]
    assert handling.parent is not None
    assert handling.parent.span_id == INCOMING_SPAN_ID
    assert handling.context is not None
    assert insight_traceparent is not None
    assert insight_traceparent.startswith(f"00-{INCOMING_TRACE_ID:032x}-{handling.context.span_id:016x}-")
    assert insight["type"] == WEIGHT_ANOMALY_TYPE
    assert insight["source"] == "/petportal/insights"
    assert insight["subject"] == str(pet_id)
    assert insight["data"]["latestKg"] == 23.5
    checker = FormatChecker()
    Draft202012Validator(
        json.loads((CONTRACTS_DIR / "envelope.schema.json").read_text()), format_checker=checker
    ).validate(insight)
    Draft202012Validator(
        json.loads((CONTRACTS_DIR / "insight.weight_anomaly.v1.schema.json").read_text()),
        format_checker=checker,
    ).validate(insight["data"])
