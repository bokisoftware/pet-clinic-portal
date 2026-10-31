import logging
from importlib.resources import files

import psycopg
from alembic import command
from alembic.config import Config
from psycopg import sql
from sqlalchemy import create_engine
from sqlalchemy.engine import URL, make_url

logger = logging.getLogger(__name__)

MAINTENANCE_DATABASE = "postgres"


def libpq_dsn(url: URL) -> str:
    return url.set(drivername="postgresql").render_as_string(hide_password=False)


def ensure_database(database_url: str) -> bool:
    url = make_url(database_url)
    name = url.database
    if not name:
        raise ValueError("DATABASE_URL has no database name")
    maintenance = libpq_dsn(url.set(database=MAINTENANCE_DATABASE))
    with psycopg.connect(maintenance, autocommit=True) as connection:
        exists = connection.execute("SELECT 1 FROM pg_database WHERE datname = %s", (name,)).fetchone()
        if exists:
            return False
        connection.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(name)))
    logger.info("database created", extra={"database": name})
    return True


def migrations_config() -> Config:
    config = Config()
    config.set_main_option("script_location", str(files("insights") / "migrations"))
    return config


def run_migrations(database_url: str) -> None:
    engine = create_engine(database_url)
    try:
        with engine.begin() as connection:
            config = migrations_config()
            config.attributes["connection"] = connection
            command.upgrade(config, "head")
    finally:
        engine.dispose()
