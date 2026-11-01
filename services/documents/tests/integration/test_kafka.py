import asyncio
import json
from collections.abc import Iterator
from typing import Any

import pytest
import sqlalchemy as sa
from aiokafka import AIOKafkaProducer
from aiokafka.admin import AIOKafkaAdminClient, NewTopic
from sqlalchemy.ext.asyncio import AsyncEngine
from testcontainers.kafka import KafkaContainer

from documents.application import create_app
from documents.db.tables import appointments, pets
from documents.events.types import APPOINTMENTS_TOPIC, PETS_TOPIC
from documents.kafka.consumer import ConsumerState
from tests.factories import PET_ID, appointment_event, pet_event
from tests.integration.conftest import settings_for

KAFKA_IMAGE = "confluentinc/cp-kafka:7.6.0"


@pytest.fixture(scope="module")
def kafka_bootstrap() -> Iterator[str]:
    with KafkaContainer(KAFKA_IMAGE).with_kraft() as container:
        yield container.get_bootstrap_server()


async def produce(bootstrap: str, messages: list[tuple[str, dict[str, Any]]]) -> None:
    admin = AIOKafkaAdminClient(bootstrap_servers=bootstrap)
    await admin.start()
    try:
        await admin.create_topics([NewTopic(name, 1, 1) for name in (APPOINTMENTS_TOPIC, PETS_TOPIC)])
    finally:
        await admin.close()
    producer = AIOKafkaProducer(bootstrap_servers=bootstrap)
    await producer.start()
    try:
        for topic, event in messages:
            await producer.send_and_wait(topic, json.dumps(event).encode(), key=event["subject"].encode())
        await producer.send_and_wait(PETS_TOPIC, b"not json", key=b"poison")
    finally:
        await producer.stop()


async def test_pet_and_appointment_events_flow_from_kafka_into_the_projection(
    engine: AsyncEngine, database_url: str, kafka_bootstrap: str
) -> None:
    await produce(kafka_bootstrap, [(PETS_TOPIC, pet_event()), (APPOINTMENTS_TOPIC, appointment_event())])
    app = create_app(
        settings_for(
            database_url,
            kafka_enabled=True,
            kafka_bootstrap_servers=kafka_bootstrap,
            kafka_group_id="docs-test",
        )
    )
    async with app.router.lifespan_context(app):
        runtime = app.state.runtime
        async with asyncio.timeout(90):
            while runtime.consumer_status.processed < 2 or runtime.consumer_status.skipped < 1:
                await asyncio.sleep(0.25)
        assert runtime.consumer_status.state == ConsumerState.CONNECTED
    async with engine.connect() as connection:
        assert await connection.scalar(sa.select(pets.c.name).where(pets.c.pet_id == PET_ID)) == "Max"
        assert await connection.scalar(sa.select(sa.func.count()).select_from(appointments)) == 1
