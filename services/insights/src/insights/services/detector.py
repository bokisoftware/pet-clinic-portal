import logging
from dataclasses import dataclass
from datetime import timedelta
from typing import Final
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncEngine

from insights.analytics.no_show_model import HIGH_RISK_FROM
from insights.analytics.weight_trend import DEFAULT_THRESHOLDS, AnomalyThresholds, WeightPoint, expect_weight
from insights.clock import Clock
from insights.db.repository import (
    appointment_by_id,
    appointments_of_owners,
    is_published,
    pet_weights,
    record_published,
    upcoming_appointments,
    weight_by_record,
)
from insights.events.builder import build_insight_event
from insights.events.envelope import CloudEvent
from insights.events.payloads import NoShowRiskData, WeightAnomalyData
from insights.events.types import INSIGHTS_TOPIC, NO_SHOW_RISK_TYPE, WEIGHT_ANOMALY_TYPE
from insights.kafka.publisher import EventPublisher, PublishError
from insights.projection.apply import AppointmentProjected, ProjectionOutcome, WeightProjected
from insights.projection.records import UPCOMING_STATUSES, AppointmentRecord
from insights.services.model_registry import ModelRegistry
from insights.services.risk import assess

logger = logging.getLogger(__name__)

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
        self,
        engine: AsyncEngine,
        publisher: EventPublisher,
        registry: ModelRegistry,
        clock: Clock,
        settings: DetectionSettings | None = None,
    ) -> None:
        self.engine = engine
        self.publisher = publisher
        self.registry = registry
        self.clock = clock
        self.settings = settings or DetectionSettings()

    async def handle(self, outcome: ProjectionOutcome) -> None:
        if isinstance(outcome, WeightProjected):
            await self.check_weight(outcome.record_id)
        elif isinstance(outcome, AppointmentProjected) and outcome.applied:
            await self.check_appointments([outcome.appointment_id])

    async def check_weight(self, record_id: UUID) -> bool:
        now = self.clock()
        async with self.engine.connect() as connection:
            record = await weight_by_record(connection, record_id)
            if record is None or not now - RECENT_WEIGHT_WINDOW <= record.measured_at <= now:
                return False
            if await is_published(connection, weight_anomaly_key(record_id)):
                return False
            history = await pet_weights(connection, record.pet_id)
        latest = WeightPoint(measured_at=record.measured_at, kg=record.kg)
        prior = [WeightPoint(measured_at=row.measured_at, kg=row.kg) for row in history]
        expectation = expect_weight(prior, latest, self.settings.weight)
        if expectation is None or not expectation.anomaly:
            return False
        payload = WeightAnomalyData(
            pet_id=record.pet_id,
            clinic_id=record.clinic_id,
            owner_user_id=record.owner_user_id,
            latest_kg=record.kg,
            expected_kg=expectation.expected_kg,
            delta_pct=expectation.delta_pct,
            measured_at=record.measured_at,
        )
        event = build_insight_event(WEIGHT_ANOMALY_TYPE, str(record.pet_id), payload, now)
        return await self.publish_once(weight_anomaly_key(record_id), event)

    async def check_appointments(self, appointment_ids: list[UUID]) -> int:
        async with self.engine.connect() as connection:
            targets = [
                row for row in [await appointment_by_id(connection, item) for item in appointment_ids] if row
            ]
            history = await appointments_of_owners(connection, [row.owner_user_id for row in targets])
        return await self.publish_risks(targets, history)

    async def sweep_upcoming(self) -> int:
        async with self.engine.connect() as connection:
            targets = await upcoming_appointments(connection, self.clock())
            history = await appointments_of_owners(connection, [row.owner_user_id for row in targets])
        return await self.publish_risks(targets, history)

    async def publish_risks(self, targets: list[AppointmentRecord], history: list[AppointmentRecord]) -> int:
        now = self.clock()
        candidates = [row for row in targets if row.status in UPCOMING_STATUSES and row.starts_at > now]
        published = 0
        for assessment in assess(candidates, history, self.registry):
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
            event = build_insight_event(NO_SHOW_RISK_TYPE, str(appointment.appointment_id), payload, now)
            if await self.publish_once(no_show_risk_key(appointment.appointment_id), event):
                published += 1
        return published

    async def publish_once(self, insight_key: str, event: CloudEvent) -> bool:
        async with self.engine.connect() as connection:
            if await is_published(connection, insight_key):
                return False
        try:
            await self.publisher.publish(INSIGHTS_TOPIC, event)
        except PublishError as error:
            logger.warning("insight not published", extra={"insightKey": insight_key, "error": str(error)})
            return False
        async with self.engine.begin() as connection:
            await record_published(connection, insight_key, event.id, event.type, self.clock())
        logger.info("insight published", extra={"insightKey": insight_key, "type": event.type})
        return True
