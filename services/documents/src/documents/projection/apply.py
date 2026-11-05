import logging
from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from pydantic import ValidationError
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncConnection

from documents.db.tables import appointments, pets, processed_events
from documents.events.payloads import AppointmentData, PetData
from documents.events.types import APPOINTMENT_TYPES, PET_TYPES
from petportal_service.envelope import CloudEvent

logger = logging.getLogger(__name__)


@dataclass(frozen=True, slots=True)
class Projected:
    subject: UUID


@dataclass(frozen=True, slots=True)
class Skipped:
    reason: str


@dataclass(frozen=True, slots=True)
class Duplicate:
    event_id: UUID


type ProjectionOutcome = Projected | Skipped | Duplicate


async def mark_processed(connection: AsyncConnection, event: CloudEvent, now: datetime) -> bool:
    statement = (
        insert(processed_events)
        .values(event_id=event.id, event_type=event.type, processed_at=now)
        .on_conflict_do_nothing(index_elements=[processed_events.c.event_id])
        .returning(processed_events.c.event_id)
    )
    return (await connection.execute(statement)).first() is not None


async def project_pet(connection: AsyncConnection, data: PetData, event_time: datetime) -> None:
    values = {
        "pet_id": data.pet_id,
        "clinic_id": data.clinic_id,
        "owner_user_id": data.owner_user_id,
        "name": data.name,
        "species": data.species,
        "archived_at": data.archived_at,
        "event_time": event_time,
    }
    statement = insert(pets).values(**values)
    statement = statement.on_conflict_do_update(
        index_elements=[pets.c.pet_id],
        set_={key: statement.excluded[key] for key in values if key != "pet_id"},
        where=pets.c.event_time <= statement.excluded.event_time,
    )
    await connection.execute(statement)


async def project_appointment(
    connection: AsyncConnection, data: AppointmentData, event_time: datetime
) -> None:
    values = {
        "appointment_id": data.appointment_id,
        "pet_id": data.pet_id,
        "clinic_id": data.clinic_id,
        "clinic_name": data.clinic_name,
        "owner_user_id": data.owner_user_id,
        "vet_user_id": data.vet_user_id,
        "starts_at": data.starts_at,
        "status": data.status,
        "event_time": event_time,
    }
    statement = insert(appointments).values(**values)
    statement = statement.on_conflict_do_update(
        index_elements=[appointments.c.appointment_id],
        set_={key: statement.excluded[key] for key in values if key != "appointment_id"},
        where=appointments.c.event_time <= statement.excluded.event_time,
    )
    await connection.execute(statement)


async def apply_event(connection: AsyncConnection, event: CloudEvent, now: datetime) -> ProjectionOutcome:
    if event.type not in APPOINTMENT_TYPES and event.type not in PET_TYPES:
        return Skipped(reason=f"unknown type {event.type}")
    try:
        if event.type in PET_TYPES:
            pet = PetData.model_validate(event.data)
            subject = pet.pet_id
        else:
            appointment = AppointmentData.model_validate(event.data)
            subject = appointment.appointment_id
    except ValidationError as error:
        logger.warning(
            "event data rejected",
            extra={"eventId": str(event.id), "type": event.type, "errors": error.errors(include_url=False)},
        )
        return Skipped(reason="invalid data")
    if not await mark_processed(connection, event, now):
        return Duplicate(event_id=event.id)
    if event.type in PET_TYPES:
        await project_pet(connection, pet, event.time)
    else:
        await project_appointment(connection, appointment, event.time)
    return Projected(subject=subject)
