from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Final

import sqlalchemy as sa
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

from petportal_service.database import ensure_database, run_migrations

POSTGRES_IMAGE: Final = "pgvector/pgvector:pg16"
POSTGRES_SETTINGS: Final = {
    "username": "pet_portal",
    "password": "pet_portal",
    "dbname": "postgres",
    "driver": "psycopg",
}


def migrated_database(server_url: str, name: str, migrations: str) -> str:
    url = make_url(server_url).set(database=name).render_as_string(hide_password=False)
    ensure_database(url)
    run_migrations(url, migrations)
    return url


@asynccontextmanager
async def emptied_engine(database_url: str, metadata: sa.MetaData) -> AsyncIterator[AsyncEngine]:
    engine = create_async_engine(database_url)
    async with engine.begin() as connection:
        names = ", ".join(table.name for table in metadata.sorted_tables)
        await connection.execute(sa.text(f"TRUNCATE {names}"))
    try:
        yield engine
    finally:
        await engine.dispose()
