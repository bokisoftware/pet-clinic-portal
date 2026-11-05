import asyncio
import logging
from typing import Final

import psycopg
import sqlalchemy as sa
from alembic import command
from alembic.config import Config
from psycopg import sql
from sqlalchemy import create_engine
from sqlalchemy.engine import URL, make_url
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

logger = logging.getLogger(__name__)

MAINTENANCE_DATABASE: Final = "postgres"
DEFAULT_CONNECT_TIMEOUT_SECONDS: Final = 10
DATABASE_CHECK_TIMEOUT_SECONDS: Final = 3.0
INITIAL_BOOTSTRAP_BACKOFF_SECONDS: Final = 1.0
MAX_BOOTSTRAP_BACKOFF_SECONDS: Final = 30.0


def libpq_dsn(url: URL) -> str:
    return url.set(drivername="postgresql").render_as_string(hide_password=False)


def ensure_database(
    database_url: str, connect_timeout_seconds: int = DEFAULT_CONNECT_TIMEOUT_SECONDS
) -> bool:
    url = make_url(database_url)
    name = url.database
    if not name:
        raise ValueError("DATABASE_URL has no database name")
    maintenance = libpq_dsn(url.set(database=MAINTENANCE_DATABASE))
    with psycopg.connect(maintenance, autocommit=True, connect_timeout=connect_timeout_seconds) as connection:
        exists = connection.execute("SELECT 1 FROM pg_database WHERE datname = %s", (name,)).fetchone()
        if exists:
            return False
        connection.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(name)))
    logger.info("database created", extra={"database": name})
    return True


def migrations_config(script_location: str) -> Config:
    config = Config()
    config.set_main_option("script_location", script_location)
    return config


def run_migrations(
    database_url: str, script_location: str, connect_timeout_seconds: int = DEFAULT_CONNECT_TIMEOUT_SECONDS
) -> None:
    engine = create_engine(database_url, connect_args={"connect_timeout": connect_timeout_seconds})
    try:
        with engine.begin() as connection:
            config = migrations_config(script_location)
            config.attributes["connection"] = connection
            command.upgrade(config, "head")
    finally:
        engine.dispose()


class Database:
    def __init__(
        self,
        database_url: str,
        script_location: str,
        connect_timeout_seconds: int = DEFAULT_CONNECT_TIMEOUT_SECONDS,
        max_backoff_seconds: float = MAX_BOOTSTRAP_BACKOFF_SECONDS,
    ) -> None:
        self.database_url = database_url
        self.script_location = script_location
        self.connect_timeout_seconds = connect_timeout_seconds
        self.max_backoff_seconds = max_backoff_seconds
        self.engine: AsyncEngine = create_async_engine(
            database_url, pool_pre_ping=True, connect_args={"connect_timeout": connect_timeout_seconds}
        )
        self.ready = asyncio.Event()

    def prepare(self) -> None:
        ensure_database(self.database_url, self.connect_timeout_seconds)
        run_migrations(self.database_url, self.script_location, self.connect_timeout_seconds)

    async def bootstrap(self) -> None:
        backoff = INITIAL_BOOTSTRAP_BACKOFF_SECONDS
        while True:
            try:
                await asyncio.to_thread(self.prepare)
            except Exception as error:
                logger.warning("database not ready", extra={"error": str(error), "retryInSeconds": backoff})
                await asyncio.sleep(backoff)
                backoff = min(backoff * 2, self.max_backoff_seconds)
                continue
            self.ready.set()
            logger.info("database ready")
            return

    async def up(self) -> bool:
        if not self.ready.is_set():
            return False
        try:
            async with asyncio.timeout(DATABASE_CHECK_TIMEOUT_SECONDS), self.engine.connect() as connection:
                await connection.execute(sa.text("SELECT 1"))
        except Exception:
            logger.debug("database check failed", exc_info=True)
            return False
        return True

    async def dispose(self) -> None:
        await self.engine.dispose()
