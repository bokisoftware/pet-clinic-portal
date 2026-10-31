from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url

from insights.db.bootstrap import ensure_database, run_migrations
from insights.db.tables import metadata


def test_migrations_match_the_table_metadata(database_url: str) -> None:
    engine = create_engine(database_url)
    with engine.connect() as connection:
        differences = compare_metadata(MigrationContext.configure(connection), metadata)
    engine.dispose()
    assert differences == []


def test_database_is_created_once_and_migrations_are_idempotent(postgres_server: str) -> None:
    url = make_url(postgres_server).set(database="insights_fresh").render_as_string(hide_password=False)
    assert ensure_database(url) is True
    assert ensure_database(url) is False
    run_migrations(url)
    run_migrations(url)
