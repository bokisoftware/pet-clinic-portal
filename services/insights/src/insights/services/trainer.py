import asyncio
import logging
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncEngine

from insights.analytics.no_show_model import (
    InsufficientData,
    TrainedModel,
    clinic_base_rates,
    train_no_show_model,
)
from insights.db.repository import all_appointments, save_model_run
from insights.services.detector import InsightDetector
from insights.services.model_registry import ModelRegistry
from insights.services.outbox import OutboxRelay
from petportal_service.clock import Clock
from petportal_service.telemetry import internal_span

logger = logging.getLogger(__name__)


@dataclass(frozen=True, slots=True)
class TrainingSchedule:
    retrain_interval_seconds: float
    untrained_retry_seconds: float


class ModelTrainer:
    def __init__(
        self,
        engine: AsyncEngine,
        registry: ModelRegistry,
        detector: InsightDetector,
        relay: OutboxRelay,
        clock: Clock,
        schedule: TrainingSchedule,
    ) -> None:
        self.engine = engine
        self.registry = registry
        self.detector = detector
        self.relay = relay
        self.clock = clock
        self.schedule = schedule
        self.first_attempt_done = asyncio.Event()

    async def train_once(self) -> TrainedModel | InsufficientData:
        with internal_span("insights retrain"):
            return await self.train_and_sweep()

    async def train_and_sweep(self) -> TrainedModel | InsufficientData:
        async with self.engine.connect() as connection:
            rows = await all_appointments(connection)
        outcome = await asyncio.to_thread(train_no_show_model, rows, self.clock())
        self.registry.base_rates = clinic_base_rates(rows)
        if isinstance(outcome, TrainedModel):
            self.registry.model = outcome
            self.registry.last_insufficient = None
            async with self.engine.begin() as connection:
                await save_model_run(connection, outcome.metadata)
            logger.info(
                "no-show model trained",
                extra={"rows": outcome.metadata.rows, "auc": outcome.metadata.auc},
            )
        else:
            self.registry.last_insufficient = outcome
            logger.info("no-show model not trained", extra={"reason": outcome.reason, "rows": outcome.rows})
        async with self.engine.begin() as connection:
            enqueued = await self.detector.sweep_upcoming(connection)
        if enqueued:
            self.relay.notify()
            logger.info("no-show risks queued", extra={"count": enqueued})
        return outcome

    def next_delay(self) -> float:
        if self.registry.model is None:
            return self.schedule.untrained_retry_seconds
        return self.schedule.retrain_interval_seconds

    async def run(self, ready: asyncio.Event) -> None:
        await ready.wait()
        while True:
            try:
                await self.train_once()
            except asyncio.CancelledError:
                raise
            except Exception:
                logger.exception("training failed")
            self.first_attempt_done.set()
            await asyncio.sleep(self.next_delay())
