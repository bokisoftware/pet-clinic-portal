from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Literal
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncConnection

from insights.analytics.no_show_features import as_of, feature_matrix, owner_priors
from insights.analytics.no_show_model import FactorContribution, RiskLevel, risk_level
from insights.db.repository import appointments_by_ids, appointments_of_owners
from insights.projection.records import AppointmentRecord
from insights.services.model_registry import ModelRegistry

type RiskSource = Literal["model", "base_rate"]


@dataclass(frozen=True, slots=True)
class RiskAssessment:
    appointment: AppointmentRecord
    probability: float
    level: RiskLevel
    top_factors: list[FactorContribution]
    source: RiskSource


def assess(
    targets: Sequence[AppointmentRecord],
    owner_history: Sequence[AppointmentRecord],
    registry: ModelRegistry,
    now: datetime,
) -> list[RiskAssessment]:
    model = registry.model
    if model is None:
        return [
            RiskAssessment(
                appointment=target,
                probability=round(registry.base_rate(target.clinic_id), 4),
                level=risk_level(registry.base_rate(target.clinic_id)),
                top_factors=[],
                source="base_rate",
            )
            for target in targets
        ]
    known = {row.appointment_id: row for row in owner_history}
    known.update({row.appointment_id: row for row in targets})
    matrix = feature_matrix(targets, owner_priors(known.values(), as_of(now)))
    probabilities = model.predict(matrix)
    return [
        RiskAssessment(
            appointment=target,
            probability=round(float(probability), 4),
            level=risk_level(float(probability)),
            top_factors=model.top_factors(matrix[index]),
            source="model",
        )
        for index, (target, probability) in enumerate(zip(targets, probabilities, strict=True))
    ]


async def assess_appointments(
    connection: AsyncConnection, registry: ModelRegistry, ids: Sequence[UUID], now: datetime
) -> list[RiskAssessment]:
    targets = await appointments_by_ids(connection, ids)
    history = await appointments_of_owners(connection, [row.owner_user_id for row in targets])
    order = {appointment_id: index for index, appointment_id in enumerate(ids)}
    targets.sort(key=lambda row: order[row.appointment_id])
    return assess(targets, history, registry, now)
