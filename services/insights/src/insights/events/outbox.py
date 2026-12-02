import asyncio
import contextlib
import logging
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Final
from uuid import UUID, uuid5

import sqlalchemy as sa
from sqlalchemy import RowMapping
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine

from insights.events.builder import build_insight_event
from insights.events.payloads import OutboundPayload
from insights.events.publisher import EventPublisher, PublishError
from insights.events.types import INSIGHTS_TOPIC
from insights.models import insight_outbox
from petportal_service.clock import Clock
from petportal_service.envelope import CloudEvent
from petportal_service.telemetry import current_traceparent

logger = logging.getLogger(__name__)


INSIGHT_EVENT_NAMESPACE: Final = UUID("5f1c7a52-0b8e-4f0e-9d39-2c6f4f0e7a11")


MAX_RETRY_DELAY_SECONDS: Final = 300


RELAY_BATCH_SIZE: Final = 100


RELAY_IDLE_SECONDS: Final = 1.0


def insight_event_id(insight_key: str) -> UUID:
    return uuid5(INSIGHT_EVENT_NAMESPACE, insight_key)


def retry_delay(attempts: int) -> timedelta:
    return timedelta(seconds=min(2 ** min(attempts, 16), MAX_RETRY_DELAY_SECONDS))


@dataclass(frozen=True, slots=True)
class PendingInsight:
    key: str
    event_type: str
    subject: str
    payload: OutboundPayload


async def enqueue_insight(connection: AsyncConnection, insight: PendingInsight, clock: Clock) -> bool:
    now = clock()
    event = build_insight_event(
        insight.event_type, insight.subject, insight.payload, now, event_id=insight_event_id(insight.key)
    )
    statement = (
        insert(insight_outbox)
        .values(
            insight_key=insight.key,
            event_id=event.id,
            topic=INSIGHTS_TOPIC,
            event_type=insight.event_type,
            envelope=event.model_dump(mode="json"),
            created_at=now,
            attempts=0,
            next_attempt_at=now,
            traceparent=current_traceparent(),
        )
        .on_conflict_do_nothing(index_elements=[insight_outbox.c.insight_key])
        .returning(insight_outbox.c.insight_key)
    )
    return (await connection.execute(statement)).first() is not None


async def pending_count(connection: AsyncConnection) -> int:
    statement = (
        sa.select(sa.func.count()).select_from(insight_outbox).where(insight_outbox.c.published_at.is_(None))
    )
    return int((await connection.execute(statement)).scalar_one())


class OutboxRelay:
    def __init__(self, engine: AsyncEngine, publisher: EventPublisher, clock: Clock) -> None:
        self.engine = engine
        self.publisher = publisher
        self.clock = clock
        self.wake = asyncio.Event()

    def notify(self) -> None:
        self.wake.set()

    async def publish_row(self, connection: AsyncConnection, row: RowMapping, now: datetime) -> bool:
        key = insight_outbox.c.insight_key == row["insight_key"]
        try:
            await self.publisher.publish(
                row["topic"], CloudEvent.model_validate(row["envelope"]), row["traceparent"]
            )
        except PublishError as error:
            attempts = row["attempts"] + 1
            await connection.execute(
                sa.update(insight_outbox)
                .where(key)
                .values(attempts=attempts, last_error=str(error), next_attempt_at=now + retry_delay(attempts))
            )
            logger.warning(
                "insight publish failed", extra={"insightKey": row["insight_key"], "attempts": attempts}
            )
            return False
        await connection.execute(
            sa.update(insight_outbox).where(key).values(published_at=self.clock(), last_error=None)
        )
        logger.info("insight published", extra={"insightKey": row["insight_key"], "type": row["event_type"]})
        return True

    async def relay_once(self) -> int:
        now = self.clock()
        published = 0
        async with self.engine.begin() as connection:
            rows = (
                await connection.execute(
                    sa.select(insight_outbox)
                    .where(insight_outbox.c.published_at.is_(None), insight_outbox.c.next_attempt_at <= now)
                    .order_by(insight_outbox.c.created_at, insight_outbox.c.insight_key)
                    .limit(RELAY_BATCH_SIZE)
                    .with_for_update(skip_locked=True)
                )
            ).mappings()
            for row in list(rows):
                if not await self.publish_row(connection, row, now):
                    break
                published += 1
        return published

    async def run(self, ready: asyncio.Event) -> None:
        await ready.wait()
        while True:
            try:
                published = await self.relay_once()
            except asyncio.CancelledError:
                raise
            except Exception:
                logger.exception("outbox relay failed")
                published = 0
            if published:
                continue
            with contextlib.suppress(TimeoutError):
                await asyncio.wait_for(self.wake.wait(), RELAY_IDLE_SECONDS)
            self.wake.clear()
