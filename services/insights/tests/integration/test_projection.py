from dataclasses import replace
from datetime import timedelta
from typing import Any
from uuid import uuid4

import sqlalchemy as sa
from sqlalchemy.ext.asyncio import AsyncEngine

from insights.db.repository import appointment_by_id, clinic_profile, pet_weights
from insights.db.tables import appointments, clinics, processed_events
from insights.projection.apply import (
    AppointmentProjected,
    ProjectionOutcome,
    WeightProjected,
    apply_event,
)
from insights.projection.records import ClinicProfile
from petportal_service.envelope import CloudEvent
from petportal_service.projection import Duplicate, Skipped
from tests.factories import NOW, appointment, appointment_event, record_event, weight_event


async def apply(engine: AsyncEngine, document: dict[str, Any]) -> ProjectionOutcome:
    async with engine.begin() as connection:
        return await apply_event(connection, CloudEvent.model_validate(document), NOW)


async def count(engine: AsyncEngine, table: sa.Table) -> int:
    async with engine.connect() as connection:
        return int((await connection.execute(sa.select(sa.func.count()).select_from(table))).scalar_one())


async def test_appointment_is_projected_with_every_field(engine: AsyncEngine) -> None:
    record = appointment(status="requested")
    outcome = await apply(engine, appointment_event(record))
    assert outcome == AppointmentProjected(appointment_id=record.appointment_id, applied=True)
    async with engine.connect() as connection:
        stored = await appointment_by_id(connection, record.appointment_id)
    assert stored == replace(record, status_time=record.booked_at)


async def test_redelivered_event_is_processed_once(engine: AsyncEngine) -> None:
    record = appointment(status="requested")
    document = appointment_event(record)
    await apply(engine, document)
    later = appointment_event(replace(record, status="confirmed"), time=record.booked_at + timedelta(hours=1))
    await apply(engine, later)
    second = await apply(engine, document)
    assert isinstance(second, Duplicate)
    assert await count(engine, processed_events) == 2
    async with engine.connect() as connection:
        stored = await appointment_by_id(connection, record.appointment_id)
    assert stored is not None
    assert stored.status == "confirmed"


async def test_older_status_event_does_not_overwrite_a_newer_one(engine: AsyncEngine) -> None:
    record = appointment(starts_at=NOW - timedelta(days=400), status="completed")
    completed = appointment_event(record, time=record.starts_at + timedelta(minutes=30))
    confirmed = appointment_event(
        replace(record, status="confirmed"), time=record.booked_at + timedelta(hours=1)
    )
    requested = appointment_event(replace(record, status="requested"), time=record.booked_at)
    assert await apply(engine, completed) == AppointmentProjected(record.appointment_id, applied=True)
    assert await apply(engine, confirmed) == AppointmentProjected(record.appointment_id, applied=False)
    assert await apply(engine, requested) == AppointmentProjected(record.appointment_id, applied=False)
    async with engine.connect() as connection:
        stored = await appointment_by_id(connection, record.appointment_id)
    assert stored is not None
    assert stored.status == "completed"
    assert stored.clinic_name == "North Paws Veterinary Clinic"
    assert await count(engine, processed_events) == 3


async def test_terminal_status_wins_a_tie_on_time(engine: AsyncEngine) -> None:
    record = appointment(status="no_show")
    same_time = record.starts_at
    await apply(engine, appointment_event(record, time=same_time))
    await apply(engine, appointment_event(replace(record, status="confirmed"), time=same_time))
    async with engine.connect() as connection:
        stored = await appointment_by_id(connection, record.appointment_id)
    assert stored is not None
    assert stored.status == "no_show"


async def test_newer_event_updates_rescheduled_times(engine: AsyncEngine) -> None:
    record = appointment(status="confirmed")
    await apply(engine, appointment_event(record, time=NOW - timedelta(days=2)))
    moved = replace(
        record, starts_at=record.starts_at + timedelta(days=1), ends_at=record.ends_at + timedelta(days=1)
    )
    await apply(engine, appointment_event(moved, time=NOW - timedelta(days=1)))
    async with engine.connect() as connection:
        stored = await appointment_by_id(connection, record.appointment_id)
    assert stored == replace(moved, status_time=NOW - timedelta(days=1))


async def test_weight_records_are_projected_and_other_kinds_skipped(engine: AsyncEngine) -> None:
    pet_id = uuid4()
    outcome = await apply(engine, weight_event(pet_id, 12.5, NOW - timedelta(days=3)))
    assert isinstance(outcome, WeightProjected)
    visit = record_event(pet_id, "visit", {"diagnosis": "ok", "medications": []}, NOW)
    assert await apply(engine, visit) == Skipped(reason="record kind visit")
    async with engine.connect() as connection:
        [stored] = await pet_weights(connection, pet_id)
    assert stored.kg == 12.5
    assert stored.measured_at == NOW - timedelta(days=3)


async def test_duplicate_weight_record_ids_are_ignored(engine: AsyncEngine) -> None:
    pet_id = uuid4()
    record_id = uuid4()
    await apply(engine, weight_event(pet_id, 12.5, NOW, record_id=record_id))
    await apply(engine, weight_event(pet_id, 99.0, NOW, record_id=record_id))
    async with engine.connect() as connection:
        weights = await pet_weights(connection, pet_id)
    assert [row.kg for row in weights] == [12.5]


async def test_event_without_clinic_name_from_before_the_contract_change(engine: AsyncEngine) -> None:
    record = appointment()
    document = appointment_event(record)
    del document["data"]["clinicName"]
    await apply(engine, document)
    async with engine.connect() as connection:
        stored = await appointment_by_id(connection, record.appointment_id)
    assert stored == replace(record, clinic_name=None, status_time=record.booked_at)


async def test_unknown_types_and_invalid_data_are_skipped_without_marking(engine: AsyncEngine) -> None:
    invoice = appointment_event(appointment()) | {"type": "petportal.invoice.issued.v1"}
    assert await apply(engine, invoice) == Skipped(reason="unknown type petportal.invoice.issued.v1")
    broken = appointment_event(appointment())
    broken["data"]["species"] = "dragon"
    assert await apply(engine, broken) == Skipped(reason="invalid data")
    bad_weight = weight_event(uuid4(), -1.0, NOW)
    assert await apply(engine, bad_weight) == Skipped(reason="invalid data")
    assert await count(engine, processed_events) == 0
    assert await count(engine, appointments) == 0


async def test_the_clinic_profile_follows_the_newest_event_and_keeps_a_known_name(
    engine: AsyncEngine,
) -> None:
    record = replace(appointment(), clinic_name="North Paws", clinic_timezone="Europe/Berlin")
    renamed = replace(
        record, appointment_id=uuid4(), clinic_name="North Paws Vets", clinic_timezone="Europe/Vienna"
    )
    await apply(engine, appointment_event(renamed, time=NOW - timedelta(hours=1)))
    await apply(engine, appointment_event(record, time=NOW - timedelta(days=3)))
    nameless = appointment_event(replace(record, appointment_id=uuid4()), time=NOW)
    del nameless["data"]["clinicName"]
    await apply(engine, nameless)
    async with engine.connect() as connection:
        profile = await clinic_profile(connection, record.clinic_id)
    assert profile == ClinicProfile(
        clinic_id=record.clinic_id, name="North Paws Vets", timezone="Europe/Berlin"
    )
    assert await count(engine, clinics) == 1
