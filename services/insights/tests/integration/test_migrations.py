import sqlalchemy as sa
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url

from insights.db.bootstrap import MIGRATIONS
from insights.db.tables import metadata
from petportal_service.database import ensure_database, migrations_config, run_migrations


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
    run_migrations(url, MIGRATIONS)
    run_migrations(url, MIGRATIONS)


def test_upgrade_keeps_previously_published_insights_published(postgres_server: str) -> None:
    url = make_url(postgres_server).set(database="insights_upgrade").render_as_string(hide_password=False)
    ensure_database(url)
    engine = create_engine(url)
    try:
        with engine.begin() as connection:
            config = migrations_config(MIGRATIONS)
            config.attributes["connection"] = connection
            command.upgrade(config, "0002")
            connection.execute(
                sa.text(
                    "INSERT INTO published_insights VALUES ('no_show_risk:a', gen_random_uuid(), "
                    "'petportal.insight.no_show_risk.v1', now())"
                )
            )
        run_migrations(url, MIGRATIONS)
        with engine.connect() as connection:
            row = connection.execute(sa.text("SELECT insight_key, published_at FROM insight_outbox")).one()
    finally:
        engine.dispose()
    assert row.insight_key == "no_show_risk:a"
    assert row.published_at is not None
