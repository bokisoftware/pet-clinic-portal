from datetime import timedelta

import sqlalchemy as sa
from sqlalchemy.ext.asyncio import AsyncEngine

from documents.db.tables import appointments, pets
from documents.projection.apply import Projected
from petportal_service.projection import Duplicate, Skipped
from tests.factories import NOW, PET_ID, appointment_event, envelope, pet_event
from tests.integration.conftest import ApiHarness


async def test_events_are_idempotent_and_order_safe(api: ApiHarness, engine: AsyncEngine) -> None:
    created = pet_event(name="Max", time=NOW)
    assert isinstance(await api.project(created), Projected)
    assert isinstance(await api.project(created), Duplicate)
    assert isinstance(
        await api.project(pet_event(kind="updated", name="Maximus", time=NOW + timedelta(hours=1))), Projected
    )
    assert isinstance(
        await api.project(pet_event(kind="updated", name="Old", time=NOW - timedelta(hours=1))), Projected
    )
    archived = pet_event(
        kind="updated", name="Maximus", time=NOW + timedelta(hours=2), archived_at="2026-11-01T11:00:00Z"
    )
    await api.project(archived)
    await api.project(appointment_event(status="confirmed", time=NOW + timedelta(hours=3)))
    await api.project(appointment_event(status="requested", time=NOW))
    async with engine.connect() as connection:
        pet = (await connection.execute(sa.select(pets).where(pets.c.pet_id == PET_ID))).one()
        status = await connection.scalar(sa.select(appointments.c.status))
    assert pet.name == "Maximus" and pet.archived_at is not None
    assert status == "confirmed"


async def test_unknown_invalid_and_broken_messages_are_skipped(api: ApiHarness) -> None:
    unknown = envelope("petportal.record.created.v1", PET_ID, {"x": 1})
    assert isinstance(await api.project(unknown), Skipped)
    invalid = envelope("petportal.pet.created.v1", PET_ID, {"petId": "nope"})
    assert await api.project(invalid) == Skipped(reason="invalid data")
    assert await api.runtime.consumer.processor.process(b"not json") == Skipped(reason="not a CloudEvent")
    assert await api.runtime.consumer.processor.process(None) == Skipped(reason="empty message")
    status = api.runtime.consumer_status
    assert status.skipped == 4


async def test_health_reports_database_and_kafka(api: ApiHarness) -> None:
    for path in ("/health", "/api/documents/health"):
        body = (await api.client.get(path)).json()
        assert body["status"] == "ok" and body["database"] == "up" and body["kafka"]["state"] == "disabled"
    await api.runtime.engine.dispose()
    api.runtime.database_ready.clear()
    down = await api.client.get("/health")
    assert down.status_code == 503 and down.json()["database"] == "down"
    assert (await api.client.get("/api/documents/pets/x/files")).status_code in (401, 503)
