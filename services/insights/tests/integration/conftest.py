import asyncio
import json
from collections.abc import AsyncIterator, Iterator
from dataclasses import dataclass
from typing import Any

import httpx
import pytest
import sqlalchemy as sa
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine
from testcontainers.postgres import PostgresContainer

from insights.application import create_app
from insights.db.bootstrap import MIGRATIONS
from insights.db.tables import metadata
from insights.kafka.publisher import RecordingPublisher
from insights.llm.fake import FakeJsonChatClient
from insights.projection.apply import ProjectionOutcome
from insights.runtime import Runtime, RuntimeOverrides
from insights.settings import Settings
from petportal_service.database import ensure_database, run_migrations
from tests.factories import JWT_SECRET, FakeClock

POSTGRES_IMAGE = "pgvector/pgvector:pg16"


@pytest.fixture(scope="session")
def postgres_server() -> Iterator[str]:
    with PostgresContainer(
        POSTGRES_IMAGE, username="pet_portal", password="pet_portal", dbname="postgres", driver="psycopg"
    ) as container:
        yield container.get_connection_url()


@pytest.fixture(scope="session")
def database_url(postgres_server: str) -> str:
    url = make_url(postgres_server).set(database="insights_test").render_as_string(hide_password=False)
    ensure_database(url)
    run_migrations(url, MIGRATIONS)
    return url


@pytest.fixture
async def engine(database_url: str) -> AsyncIterator[AsyncEngine]:
    created = create_async_engine(database_url)
    async with created.begin() as connection:
        names = ", ".join(table.name for table in metadata.sorted_tables)
        await connection.execute(sa.text(f"TRUNCATE {names}"))
    yield created
    await created.dispose()


@dataclass
class ApiHarness:
    client: httpx.AsyncClient
    runtime: Runtime
    publisher: RecordingPublisher
    llm: FakeJsonChatClient
    clock: FakeClock

    async def flush(self) -> int:
        return await self.runtime.relay.relay_once()

    async def project(self, event: dict[str, Any]) -> ProjectionOutcome:
        return await self.runtime.processor.process(json.dumps(event).encode())


def settings_for(database_url: str, **overrides: Any) -> Settings:
    values: dict[str, Any] = {
        "database_url": database_url,
        "jwt_secret": JWT_SECRET,
        "kafka_enabled": False,
        "retrain_interval_seconds": 3600,
        "untrained_retry_seconds": 3600,
        **overrides,
    }
    return Settings.model_validate(values)


@pytest.fixture
async def api(engine: AsyncEngine, database_url: str) -> AsyncIterator[ApiHarness]:
    publisher = RecordingPublisher()
    llm = FakeJsonChatClient()
    clock = FakeClock()
    app = create_app(
        settings_for(database_url),
        RuntimeOverrides(publisher=publisher, llm=llm, clock=clock, background_relay=False),
    )
    async with app.router.lifespan_context(app):
        runtime: Runtime = app.state.runtime
        await asyncio.wait_for(runtime.database_ready.wait(), 60)
        await asyncio.wait_for(runtime.trainer.first_attempt_done.wait(), 60)
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://insights.test") as client:
            yield ApiHarness(client=client, runtime=runtime, publisher=publisher, llm=llm, clock=clock)
