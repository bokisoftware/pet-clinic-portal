from dataclasses import dataclass
from datetime import timedelta
from typing import Final
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncConnection

from insights.analytics.no_show_model import HIGH_RISK_FROM
from insights.analytics.weight_trend import DEFAULT_THRESHOLDS, AnomalyThresholds, WeightPoint, expect_weight
from insights.db.repository import (
    appointments_by_ids,
    appointments_of_owners,
    pet_weights,
    upcoming_appointments,
)
from insights.events.payloads import NoShowRiskData, WeightAnomalyData
from insights.events.types import NO_SHOW_RISK_TYPE, WEIGHT_ANOMALY_TYPE
from insights.projection.apply import AppointmentProjected, ProjectionOutcome, WeightProjected
from insights.projection.records import UPCOMING_STATUSES, AppointmentRecord
from insights.services.model_registry import ModelRegistry
from insights.services.outbox import PendingInsight, enqueue_insight
from insights.services.risk import assess
from petportal_service.clock import Clock

RECENT_WEIGHT_WINDOW: Final = timedelta(days=30)


@dataclass(frozen=True, slots=True)
class DetectionSettings:
    weight: AnomalyThresholds = DEFAULT_THRESHOLDS
    risk_publish_from: float = HIGH_RISK_FROM


def weight_anomaly_key(record_id: UUID) -> str:
    return f"weight_anomaly:{record_id}"


def no_show_risk_key(appointment_id: UUID) -> str:
    return f"no_show_risk:{appointment_id}"


class InsightDetector:
    def __init__(
        self, registry: ModelRegistry, clock: Clock, settings: DetectionSettings | None = None
    ) -> None:
        self.registry = registry
        self.clock = clock
        self.settings = settings or DetectionSettings()

    async def handle(self, connection: AsyncConnection, outcome: ProjectionOutcome) -> int:
        if isinstance(outcome, WeightProjected):
            return int(await self.check_newest_weight(connection, outcome.pet_id))
        if isinstance(outcome, AppointmentProjected) and outcome.applied:
            return await self.check_appointments(connection, [outcome.appointment_id])
        return 0

    async def check_newest_weight(self, connection: AsyncConnection, pet_id: UUID) -> bool:
        now = self.clock()
        history = await pet_weights(connection, pet_id)
        if not history:
            return False
        newest = history[-1]
        if not now - RECENT_WEIGHT_WINDOW <= newest.measured_at <= now:
            return False
        latest = WeightPoint(measured_at=newest.measured_at, kg=newest.kg)
        prior = [WeightPoint(measured_at=row.measured_at, kg=row.kg) for row in history[:-1]]
        expectation = expect_weight(prior, latest, self.settings.weight)
        if expectation is None or not expectation.anomaly:
            return False
        payload = WeightAnomalyData(
            pet_id=newest.pet_id,
            clinic_id=newest.clinic_id,
            owner_user_id=newest.owner_user_id,
            latest_kg=newest.kg,
            expected_kg=expectation.expected_kg,
            delta_pct=expectation.delta_pct,
            measured_at=newest.measured_at,
        )
        insight = PendingInsight(
            weight_anomaly_key(newest.record_id), WEIGHT_ANOMALY_TYPE, str(pet_id), payload
        )
        return await enqueue_insight(connection, insight, self.clock)

    async def check_appointments(self, connection: AsyncConnection, appointment_ids: list[UUID]) -> int:
        targets = await appointments_by_ids(connection, appointment_ids)
        history = await appointments_of_owners(connection, [row.owner_user_id for row in targets])
        return await self.enqueue_risks(connection, targets, history)

    async def sweep_upcoming(self, connection: AsyncConnection) -> int:
        targets = await upcoming_appointments(connection, self.clock())
        history = await appointments_of_owners(connection, [row.owner_user_id for row in targets])
        return await self.enqueue_risks(connection, targets, history)

    async def enqueue_risks(
        self, connection: AsyncConnection, targets: list[AppointmentRecord], history: list[AppointmentRecord]
    ) -> int:
        now = self.clock()
        candidates = [row for row in targets if row.status in UPCOMING_STATUSES and row.starts_at > now]
        enqueued = 0
        for assessment in assess(candidates, history, self.registry, now):
            if assessment.probability < self.settings.risk_publish_from:
                continue
            appointment = assessment.appointment
            payload = NoShowRiskData(
                appointment_id=appointment.appointment_id,
                clinic_id=appointment.clinic_id,
                vet_user_id=appointment.vet_user_id,
                starts_at=appointment.starts_at,
                probability=assessment.probability,
            )
            key = no_show_risk_key(appointment.appointment_id)
            insight = PendingInsight(key, NO_SHOW_RISK_TYPE, str(appointment.appointment_id), payload)
            if await enqueue_insight(connection, insight, self.clock):
                enqueued += 1
        return enqueued
