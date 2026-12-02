from collections.abc import Sequence
from datetime import datetime
from uuid import UUID

import sqlalchemy as sa
from sqlalchemy.ext.asyncio import AsyncConnection

from insights.models import appointments, clinics, model_runs, weights
from insights.no_show_model.model import ModelMetadata
from insights.projection.records import UPCOMING_STATUSES, AppointmentRecord, ClinicProfile, WeightRecord


async def appointments_by_ids(connection: AsyncConnection, ids: Sequence[UUID]) -> list[AppointmentRecord]:
    if not ids:
        return []
    result = await connection.execute(sa.select(appointments).where(appointments.c.appointment_id.in_(ids)))
    return [AppointmentRecord.from_row(row) for row in result.mappings()]


async def appointment_by_id(connection: AsyncConnection, appointment_id: UUID) -> AppointmentRecord | None:
    found = await appointments_by_ids(connection, [appointment_id])
    return found[0] if found else None


async def appointments_of_owners(
    connection: AsyncConnection, owner_ids: Sequence[UUID]
) -> list[AppointmentRecord]:
    if not owner_ids:
        return []
    result = await connection.execute(
        sa.select(appointments).where(appointments.c.owner_user_id.in_(set(owner_ids)))
    )
    return [AppointmentRecord.from_row(row) for row in result.mappings()]


async def all_appointments(connection: AsyncConnection) -> list[AppointmentRecord]:
    result = await connection.execute(sa.select(appointments))
    return [AppointmentRecord.from_row(row) for row in result.mappings()]


async def clinic_profile(connection: AsyncConnection, clinic_id: UUID) -> ClinicProfile | None:
    result = await connection.execute(sa.select(clinics).where(clinics.c.clinic_id == clinic_id))
    row = result.mappings().first()
    return ClinicProfile.from_row(row) if row is not None else None


async def clinic_appointments(
    connection: AsyncConnection, clinic_id: UUID, since: datetime | None = None
) -> list[AppointmentRecord]:
    query = sa.select(appointments).where(appointments.c.clinic_id == clinic_id)
    if since is not None:
        query = query.where(sa.or_(appointments.c.starts_at >= since, appointments.c.status_time >= since))
    result = await connection.execute(query)
    return [AppointmentRecord.from_row(row) for row in result.mappings()]


async def upcoming_appointments(connection: AsyncConnection, now: datetime) -> list[AppointmentRecord]:
    result = await connection.execute(
        sa.select(appointments).where(
            appointments.c.starts_at > now, appointments.c.status.in_(sorted(UPCOMING_STATUSES))
        )
    )
    return [AppointmentRecord.from_row(row) for row in result.mappings()]


async def pet_weights(connection: AsyncConnection, pet_id: UUID) -> list[WeightRecord]:
    result = await connection.execute(
        sa.select(weights)
        .where(weights.c.pet_id == pet_id)
        .order_by(weights.c.measured_at, weights.c.record_id)
    )
    return [WeightRecord.from_row(row) for row in result.mappings()]


async def latest_pet_appointment(connection: AsyncConnection, pet_id: UUID) -> AppointmentRecord | None:
    row = (
        (
            await connection.execute(
                sa.select(appointments)
                .where(appointments.c.pet_id == pet_id)
                .order_by(appointments.c.starts_at.desc())
                .limit(1)
            )
        )
        .mappings()
        .first()
    )
    return AppointmentRecord.from_row(row) if row else None


async def save_model_run(connection: AsyncConnection, metadata: ModelMetadata) -> None:
    await connection.execute(
        sa.insert(model_runs).values(
            trained_at=metadata.trained_at,
            rows=metadata.rows,
            holdout_rows=metadata.holdout_rows,
            auc=metadata.auc,
            positive_rate=metadata.positive_rate,
            features=list(metadata.features),
        )
    )


async def latest_model_run(connection: AsyncConnection) -> ModelMetadata | None:
    row = (
        (await connection.execute(sa.select(model_runs).order_by(model_runs.c.trained_at.desc()).limit(1)))
        .mappings()
        .first()
    )
    if row is None:
        return None
    return ModelMetadata(
        trained_at=row["trained_at"],
        rows=row["rows"],
        holdout_rows=row["holdout_rows"],
        auc=row["auc"],
        positive_rate=row["positive_rate"],
        features=tuple(row["features"]),
    )
