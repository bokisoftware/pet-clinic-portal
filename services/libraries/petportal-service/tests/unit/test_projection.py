import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Any, cast
from uuid import UUID, uuid4

from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine

from petportal_service.envelope import CloudEvent
from petportal_service.kafka_consumer import ConsumerStatus
from petportal_service.projection import Duplicate, EventProcessor, Projection, Skipped

NOW = datetime(2026, 11, 7, 12, 0, tzinfo=UTC)


class FakeEngine:
    def __init__(self) -> None:
        self.transactions = 0

    @asynccontextmanager
    async def begin(self) -> AsyncIterator[object]:
        self.transactions += 1
        yield object()


def envelope(event_id: UUID) -> bytes:
    return json.dumps(
        {
            "specversion": "1.0",
            "id": str(event_id),
            "source": "/petportal/api",
            "type": "petportal.pet.updated.v1",
            "time": NOW.isoformat(),
            "subject": "pet",
            "datacontenttype": "application/json",
            "data": {},
        }
    ).encode()


def processor(outcome: object, after: list[str]) -> tuple[EventProcessor[object], ConsumerStatus, FakeEngine]:
    async def project(_connection: AsyncConnection, event: CloudEvent, now: datetime) -> Projection[object]:
        assert now == NOW
        return Projection(outcome=outcome, after_commit=lambda: after.append(str(event.id)))

    status = ConsumerStatus()
    engine = FakeEngine()
    return EventProcessor(cast(AsyncEngine, cast(Any, engine)), project, lambda: NOW, status), status, engine


async def test_a_projected_event_counts_as_processed_and_runs_its_after_commit_step() -> None:
    after: list[str] = []
    event_id = uuid4()
    events, status, engine = processor("projected", after)

    assert await events.process(envelope(event_id)) == "projected"

    assert (status.processed, status.skipped, status.duplicates) == (1, 0, 0)
    assert after == [str(event_id)]
    assert engine.transactions == 1


async def test_skipped_and_duplicate_outcomes_are_counted_apart() -> None:
    skipping, skipped_status, _ = processor(Skipped(reason="unknown type"), [])
    repeating, duplicate_status, _ = processor(Duplicate(event_id=uuid4()), [])

    await skipping.process(envelope(uuid4()))
    await repeating.process(envelope(uuid4()))

    assert skipped_status.skipped == 1
    assert duplicate_status.duplicates == 1


async def test_empty_and_malformed_messages_are_skipped_without_a_transaction() -> None:
    events, status, engine = processor("projected", [])

    assert await events.process(None) == Skipped(reason="empty message")
    assert await events.process(b"not json") == Skipped(reason="not a CloudEvent")

    assert status.skipped == 2
    assert engine.transactions == 0
