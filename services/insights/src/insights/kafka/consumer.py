from collections.abc import Awaitable, Callable
from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncConnection

from insights.projection.apply import ProjectionOutcome, apply_event
from insights.services.detector import InsightDetector
from insights.services.outbox import OutboxRelay
from petportal_service.envelope import CloudEvent
from petportal_service.projection import Projection


def insight_projection(
    detector: InsightDetector, relay: OutboxRelay
) -> Callable[[AsyncConnection, CloudEvent, datetime], Awaitable[Projection[ProjectionOutcome]]]:
    async def project(
        connection: AsyncConnection, event: CloudEvent, now: datetime
    ) -> Projection[ProjectionOutcome]:
        outcome = await apply_event(connection, event, now)
        enqueued = await detector.handle(connection, outcome)
        return Projection(outcome=outcome, after_commit=relay.notify if enqueued else None)

    return project
