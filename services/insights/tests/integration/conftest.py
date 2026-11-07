import asyncio
import json
from collections.abc import AsyncIterator, Iterator
from dataclasses import dataclass
from typing import Any

import httpx
import pytest
from sqlalchemy.ext.asyncio import AsyncEngine
from testcontainers.postgres import PostgresContainer

from insights.application import create_app
from insights.db.bootstrap import MIGRATIONS
from insights.db.tables import metadata
from insights.kafka.publisher import RecordingPublisher
from insights.llm.fake import FakeJsonChatClient
from insights.projection.apply import ProjectionOutcome
from insights.runtime import Runtime, RuntimeOverrides
from insights.settings import Settings
from petportal_service.database_testing import (
    POSTGRES_IMAGE,
    POSTGRES_SETTINGS,
    emptied_engine,
    migrated_database,
)
from tests.factories import JWT_SECRET, FakeClock


@pytest.fixture(scope="session")
def postgres_server() -> Iterator[str]:
    with PostgresContainer(POSTGRES_IMAGE, **POSTGRES_SETTINGS) as container:
        yield container.get_connection_url()


@pytest.fixture(scope="session")
def database_url(postgres_server: str) -> str:
    return migrated_database(postgres_server, "insights_test", MIGRATIONS)


@pytest.fixture
async def engine(database_url: str) -> AsyncIterator[AsyncEngine]:
    async with emptied_engine(database_url, metadata) as created:
        yield created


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
