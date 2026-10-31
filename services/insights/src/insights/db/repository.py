from collections.abc import Sequence
from datetime import datetime
from typing import Any
from uuid import UUID

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncConnection

from insights.analytics.no_show_model import ModelMetadata
from insights.db.tables import appointments, model_runs, published_insights, weights
from insights.projection.records import UPCOMING_STATUSES, AppointmentRecord, WeightRecord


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


async def clinic_appointments(connection: AsyncConnection, clinic_id: UUID) -> list[AppointmentRecord]:
    result = await connection.execute(sa.select(appointments).where(appointments.c.clinic_id == clinic_id))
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
        sa.select(weights).where(weights.c.pet_id == pet_id).order_by(weights.c.measured_at)
    )
    return [WeightRecord.from_row(row) for row in result.mappings()]


async def weight_by_record(connection: AsyncConnection, record_id: UUID) -> WeightRecord | None:
    row = (
        (await connection.execute(sa.select(weights).where(weights.c.record_id == record_id)))
        .mappings()
        .first()
    )
    return WeightRecord.from_row(row) if row else None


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


async def is_published(connection: AsyncConnection, insight_key: str) -> bool:
    statement = sa.select(published_insights.c.insight_key).where(
        published_insights.c.insight_key == insight_key
    )
    return (await connection.execute(statement)).first() is not None


async def record_published(
    connection: AsyncConnection, insight_key: str, event_id: UUID, event_type: str, published_at: datetime
) -> None:
    await connection.execute(
        insert(published_insights)
        .values(insight_key=insight_key, event_id=event_id, event_type=event_type, published_at=published_at)
        .on_conflict_do_nothing(index_elements=[published_insights.c.insight_key])
    )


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


async def latest_model_run(connection: AsyncConnection) -> dict[str, Any] | None:
    row = (
        (await connection.execute(sa.select(model_runs).order_by(model_runs.c.trained_at.desc()).limit(1)))
        .mappings()
        .first()
    )
    return dict(row) if row else None
