import logging
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

import sqlalchemy as sa
from pydantic import ValidationError
from sqlalchemy.dialects import postgresql
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine

from petportal_service.clock import Clock
from petportal_service.envelope import CloudEvent, parse_envelope
from petportal_service.kafka_consumer import ConsumerStatus

logger = logging.getLogger(__name__)


@dataclass(frozen=True, slots=True)
class Skipped:
    reason: str


@dataclass(frozen=True, slots=True)
class Duplicate:
    event_id: UUID


@dataclass(frozen=True, slots=True)
class Projection[Outcome]:
    outcome: Outcome
    after_commit: Callable[[], None] | None = None


type Project[Outcome] = Callable[[AsyncConnection, CloudEvent, datetime], Awaitable[Projection[Outcome]]]


def processed_events_table(metadata: sa.MetaData) -> sa.Table:
    return sa.Table(
        "processed_events",
        metadata,
        sa.Column("event_id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("event_type", sa.Text(), nullable=False),
        sa.Column("processed_at", sa.DateTime(timezone=True), nullable=False),
    )


async def mark_processed(
    connection: AsyncConnection, table: sa.Table, event: CloudEvent, now: datetime
) -> bool:
    statement = (
        postgresql.insert(table)
        .values(event_id=event.id, event_type=event.type, processed_at=now)
        .on_conflict_do_nothing(index_elements=[table.c.event_id])
        .returning(table.c.event_id)
    )
    return (await connection.execute(statement)).first() is not None


class EventProcessor[Outcome]:
    def __init__(
        self, engine: AsyncEngine, project: Project[Outcome], clock: Clock, status: ConsumerStatus
    ) -> None:
        self.engine = engine
        self.project = project
        self.clock = clock
        self.status = status

    async def process(self, raw: bytes | None) -> Outcome | Skipped:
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
            projection = await self.project(connection, event, self.clock())
        self.count(projection.outcome)
        if projection.after_commit is not None:
            projection.after_commit()
        return projection.outcome

    def count(self, outcome: object) -> None:
        if isinstance(outcome, Skipped):
            self.status.skipped += 1
        elif isinstance(outcome, Duplicate):
            self.status.duplicates += 1
        else:
            self.status.processed += 1
