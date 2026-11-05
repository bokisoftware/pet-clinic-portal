import logging
from dataclasses import dataclass
from datetime import datetime
from typing import Final
from uuid import UUID

import sqlalchemy as sa
from pydantic import ValidationError
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncConnection

from insights.db.tables import appointments, processed_events, weights
from insights.events.payloads import AppointmentData, RecordCreatedData, WeightMeasurement
from insights.events.types import APPOINTMENT_TYPES, RECORD_CREATED_TYPE, AppointmentStatus
from petportal_service.envelope import CloudEvent

logger = logging.getLogger(__name__)

STATUS_RANK: Final[dict[AppointmentStatus, int]] = {
    "requested": 0,
    "confirmed": 1,
    "cancelled": 2,
    "completed": 2,
    "no_show": 2,
}


@dataclass(frozen=True, slots=True)
class AppointmentProjected:
    appointment_id: UUID
    applied: bool


@dataclass(frozen=True, slots=True)
class WeightProjected:
    record_id: UUID
    pet_id: UUID


@dataclass(frozen=True, slots=True)
class Skipped:
    reason: str


@dataclass(frozen=True, slots=True)
class Duplicate:
    event_id: UUID


type ProjectionOutcome = AppointmentProjected | WeightProjected | Skipped | Duplicate


def is_known_type(event_type: str) -> bool:
    return event_type in APPOINTMENT_TYPES or event_type == RECORD_CREATED_TYPE


async def mark_processed(connection: AsyncConnection, event: CloudEvent, now: datetime) -> bool:
    statement = (
        insert(processed_events)
        .values(event_id=event.id, event_type=event.type, processed_at=now)
        .on_conflict_do_nothing(index_elements=[processed_events.c.event_id])
        .returning(processed_events.c.event_id)
    )
    return (await connection.execute(statement)).first() is not None


async def project_appointment(
    connection: AsyncConnection, event: CloudEvent, data: AppointmentData, now: datetime
) -> bool:
    values = {
        "appointment_id": data.appointment_id,
        "clinic_id": data.clinic_id,
        "clinic_name": data.clinic_name,
        "clinic_timezone": data.clinic_timezone,
        "pet_id": data.pet_id,
        "owner_user_id": data.owner_user_id,
        "vet_user_id": data.vet_user_id,
        "species": data.species,
        "pet_birth_date": data.pet_birth_date,
        "booked_at": data.booked_at,
        "starts_at": data.starts_at,
        "ends_at": data.ends_at,
        "status": data.status,
        "status_rank": STATUS_RANK[data.status],
        "status_time": event.time,
        "reason": data.reason,
        "urgency": data.urgency,
        "updated_at": now,
    }
    statement = insert(appointments).values(**values)
    newer = sa.tuple_(appointments.c.status_time, appointments.c.status_rank) < sa.tuple_(
        statement.excluded.status_time, statement.excluded.status_rank
    )
    upsert = statement.on_conflict_do_update(
        index_elements=[appointments.c.appointment_id],
        set_={key: statement.excluded[key] for key in values if key != "appointment_id"},
        where=newer,
    ).returning(appointments.c.appointment_id)
    return (await connection.execute(upsert)).first() is not None


async def project_weight(connection: AsyncConnection, event: CloudEvent, data: RecordCreatedData) -> None:
    measurement = WeightMeasurement.model_validate(data.data)
    statement = (
        insert(weights)
        .values(
            record_id=data.record_id,
            pet_id=data.pet_id,
            clinic_id=data.clinic_id,
            owner_user_id=data.owner_user_id,
            kg=measurement.kg,
            measured_at=data.occurred_at,
            event_time=event.time,
        )
        .on_conflict_do_nothing(index_elements=[weights.c.record_id])
    )
    await connection.execute(statement)


def decode_payload(event: CloudEvent) -> AppointmentData | RecordCreatedData | Skipped:
    if not is_known_type(event.type):
        return Skipped(reason=f"unknown type {event.type}")
    try:
        if event.type != RECORD_CREATED_TYPE:
            return AppointmentData.model_validate(event.data)
        record = RecordCreatedData.model_validate(event.data)
        if record.kind != "weight":
            return Skipped(reason=f"record kind {record.kind}")
        WeightMeasurement.model_validate(record.data)
    except ValidationError as error:
        logger.warning(
            "event data rejected",
            extra={"eventId": str(event.id), "type": event.type, "errors": error.errors(include_url=False)},
        )
        return Skipped(reason="invalid data")
    return record


async def apply_event(connection: AsyncConnection, event: CloudEvent, now: datetime) -> ProjectionOutcome:
    payload = decode_payload(event)
    if isinstance(payload, Skipped):
        return payload
    if not await mark_processed(connection, event, now):
        return Duplicate(event_id=event.id)
    if isinstance(payload, RecordCreatedData):
        await project_weight(connection, event, payload)
        return WeightProjected(record_id=payload.record_id, pet_id=payload.pet_id)
    applied = await project_appointment(connection, event, payload, now)
    return AppointmentProjected(appointment_id=payload.appointment_id, applied=applied)
