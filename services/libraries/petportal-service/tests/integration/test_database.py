import asyncio
from collections.abc import Iterator
from pathlib import Path
from uuid import uuid4

import pytest
import sqlalchemy as sa
from opentelemetry.trace import SpanKind
from sqlalchemy.engine import make_url
from testcontainers.postgres import PostgresContainer

from petportal_service.database import Database, ensure_database, run_migrations
from petportal_service.telemetry import internal_span
from petportal_service.telemetry_testing import InMemoryTelemetry

MIGRATIONS = str(Path(__file__).parent / "migrations")


@pytest.fixture(scope="module")
def server_url() -> Iterator[str]:
    with PostgresContainer("postgres:17-alpine", driver="psycopg") as container:
        yield container.get_connection_url()


def fresh_url(server_url: str) -> str:
    return (
        make_url(server_url).set(database=f"shared_{uuid4().hex[:12]}").render_as_string(hide_password=False)
    )


def test_ensure_database_creates_once_and_migrations_run(server_url: str) -> None:
    url = fresh_url(server_url)
    assert ensure_database(url) is True
    assert ensure_database(url) is False
    run_migrations(url, MIGRATIONS)
    engine = sa.create_engine(url)
    with engine.connect() as connection:
        assert connection.execute(sa.text("SELECT version_num FROM alembic_version")).scalar_one() == "0001"
    engine.dispose()


def test_ensure_database_needs_a_name() -> None:
    with pytest.raises(ValueError, match="no database name"):
        ensure_database("postgresql+psycopg://user:pass@localhost:5432")


async def test_database_bootstraps_and_reports_health(server_url: str, otel: InMemoryTelemetry) -> None:
    database = Database(fresh_url(server_url), MIGRATIONS)
    assert await database.up() is False
    await asyncio.wait_for(database.bootstrap(), 60)
    assert database.ready.is_set()
    with internal_span("query"):
        assert await database.up() is True
    database_spans = [span for span in otel.finished_spans() if span.kind is SpanKind.CLIENT]
    assert any(
        span.attributes and span.attributes.get("db.system") == "postgresql" for span in database_spans
    )
    await database.dispose()


async def test_bootstrap_retries_until_the_server_answers(server_url: str) -> None:
    unreachable = make_url(server_url).set(port=1, database="nowhere").render_as_string(hide_password=False)
    database = Database(unreachable, MIGRATIONS, connect_timeout_seconds=1, max_backoff_seconds=0.01)
    with pytest.raises(TimeoutError):
        await asyncio.wait_for(database.bootstrap(), 2.5)
    assert not database.ready.is_set()
    database.ready.set()
    assert await database.up() is False
    await database.dispose()
