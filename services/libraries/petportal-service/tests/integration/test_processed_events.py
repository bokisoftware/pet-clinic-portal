from collections.abc import AsyncIterator
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

import pytest
import sqlalchemy as sa
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine
from testcontainers.postgres import PostgresContainer

from petportal_service.envelope import CloudEvent
from petportal_service.projection import mark_processed, processed_events_table
from petportal_service.testing.database import (
    POSTGRES_IMAGE,
    POSTGRES_SETTINGS,
    emptied_engine,
    migrated_database,
)

NOW = datetime(2026, 11, 7, 12, 0, tzinfo=UTC)
MIGRATIONS = str(Path(__file__).parent / "migrations")


@pytest.fixture(scope="module")
async def engine() -> AsyncIterator[AsyncEngine]:
    with PostgresContainer("postgres:17-alpine", driver="psycopg") as container:
        engine = create_async_engine(container.get_connection_url())
        yield engine
        await engine.dispose()


async def test_an_event_is_marked_once(engine: AsyncEngine) -> None:
    metadata = sa.MetaData()
    table = processed_events_table(metadata)
    async with engine.begin() as connection:
        await connection.run_sync(metadata.create_all)
    event = CloudEvent(
        specversion="1.0",
        id=uuid4(),
        source="/petportal/api",
        type="petportal.pet.updated.v1",
        time=NOW,
        subject="pet",
        datacontenttype="application/json",
        data={},
    )

    async with engine.begin() as connection:
        first = await mark_processed(connection, table, event, NOW)
        second = await mark_processed(connection, table, event, NOW)

    assert (first, second) == (True, False)


async def test_a_migrated_test_database_starts_empty() -> None:
    metadata = sa.MetaData()
    widgets = sa.Table("widgets", metadata, sa.Column("id", sa.Integer(), primary_key=True))
    with PostgresContainer(POSTGRES_IMAGE, **POSTGRES_SETTINGS) as container:
        url = migrated_database(container.get_connection_url(), "library_test", MIGRATIONS)
        async with emptied_engine(url, metadata) as first, first.begin() as connection:
            await connection.execute(widgets.insert().values(id=1))
        async with emptied_engine(url, metadata) as second, second.connect() as connection:
            assert (
                await connection.execute(sa.select(sa.func.count()).select_from(widgets))
            ).scalar_one() == 0
