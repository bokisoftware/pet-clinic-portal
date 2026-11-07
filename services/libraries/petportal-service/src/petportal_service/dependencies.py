import asyncio
from collections.abc import AsyncIterator, Callable
from typing import Protocol

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine

from petportal_service.errors import ApiError


class DatabaseRuntime(Protocol):
    @property
    def engine(self) -> AsyncEngine: ...

    @property
    def database_ready(self) -> asyncio.Event: ...


type ConnectionDependency = Callable[[Request], AsyncIterator[AsyncConnection]]


def connection_dependency(
    runtime_of: Callable[[Request], DatabaseRuntime], service_name: str
) -> ConnectionDependency:
    async def get_connection(request: Request) -> AsyncIterator[AsyncConnection]:
        runtime = runtime_of(request)
        if not runtime.database_ready.is_set():
            raise ApiError(503, f"The {service_name} database is not ready yet")
        async with runtime.engine.begin() as connection:
            yield connection

    return get_connection
