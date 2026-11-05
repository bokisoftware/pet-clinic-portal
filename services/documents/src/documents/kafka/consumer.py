import logging

from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncEngine

from documents.projection.apply import Duplicate, ProjectionOutcome, Skipped, apply_event
from petportal_service.clock import Clock
from petportal_service.envelope import parse_envelope
from petportal_service.kafka_consumer import ConsumerStatus

logger = logging.getLogger(__name__)


class EventProcessor:
    def __init__(self, engine: AsyncEngine, clock: Clock, status: ConsumerStatus) -> None:
        self.engine = engine
        self.clock = clock
        self.status = status

    async def process(self, raw: bytes | None) -> ProjectionOutcome:
        if raw is None:
            self.status.skipped += 1
            return Skipped(reason="empty message")
        try:
            event = parse_envelope(raw)
        except ValidationError as error:
            logger.warning("message is not a CloudEvent", extra={"errors": error.errors(include_url=False)})
            self.status.skipped += 1
            return Skipped(reason="not a CloudEvent")
        async with self.engine.begin() as connection:
            outcome = await apply_event(connection, event, self.clock())
        if isinstance(outcome, Skipped):
            self.status.skipped += 1
        elif isinstance(outcome, Duplicate):
            self.status.duplicates += 1
        else:
            self.status.processed += 1
        return outcome
