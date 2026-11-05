import asyncio
import json
from collections.abc import AsyncIterator, Callable, Iterator
from dataclasses import dataclass, field
from typing import Any

import httpx
import pytest
import sqlalchemy as sa
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine
from testcontainers.postgres import PostgresContainer

from documents.application import create_app
from documents.db.bootstrap import MIGRATIONS
from documents.db.tables import metadata
from documents.projection.apply import ProjectionOutcome
from documents.runtime import Runtime, RuntimeOverrides
from documents.settings import Settings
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
    url = make_url(postgres_server).set(database="documents_test").render_as_string(hide_password=False)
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
class Upstreams:
    routes: dict[str, Callable[[httpx.Request], httpx.Response]] = field(default_factory=dict)
    requests: list[httpx.Request] = field(default_factory=list)

    def handle(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        for prefix, respond in self.routes.items():
            if request.url.path.startswith(prefix):
                return respond(request)
        return httpx.Response(404)

    def json(self, prefix: str, body: Any, status: int = 200) -> None:
        self.routes[prefix] = lambda _: httpx.Response(status, json=body)


@dataclass
class ApiHarness:
    client: httpx.AsyncClient
    runtime: Runtime
    clock: FakeClock
    upstreams: Upstreams

    async def project(self, event: dict[str, Any]) -> ProjectionOutcome:
        return await self.runtime.processor.process(json.dumps(event).encode())


def settings_for(database_url: str, **overrides: Any) -> Settings:
    values: dict[str, Any] = {
        "database_url": database_url,
        "jwt_secret": JWT_SECRET,
        "kafka_enabled": False,
        "api_base_url": "http://api.test",
        "billing_base_url": "http://billing.test",
        **overrides,
    }
    return Settings.model_validate(values)


@pytest.fixture
async def api(engine: AsyncEngine, database_url: str) -> AsyncIterator[ApiHarness]:
    clock = FakeClock()
    upstreams = Upstreams()
    app = create_app(
        settings_for(database_url),
        RuntimeOverrides(clock=clock, upstream_transport=httpx.MockTransport(upstreams.handle)),
    )
    async with app.router.lifespan_context(app):
        runtime: Runtime = app.state.runtime
        await asyncio.wait_for(runtime.database_ready.wait(), 60)
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://documents.test") as client:
            yield ApiHarness(client=client, runtime=runtime, clock=clock, upstreams=upstreams)
