from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncConnection

from documents.runtime import Runtime
from petportal_service.errors import ApiError


def get_runtime(request: Request) -> Runtime:
    runtime: Runtime = request.app.state.runtime
    return runtime


RuntimeDep = Annotated[Runtime, Depends(get_runtime)]


async def get_connection(runtime: RuntimeDep) -> AsyncIterator[AsyncConnection]:
    if not runtime.database_ready.is_set():
        raise ApiError(503, "The documents database is not ready yet")
    async with runtime.engine.begin() as connection:
        yield connection


ConnectionDep = Annotated[AsyncConnection, Depends(get_connection)]
