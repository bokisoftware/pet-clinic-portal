from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncConnection

from documents.runtime import Runtime
from petportal_service.dependencies import connection_dependency


def get_runtime(request: Request) -> Runtime:
    runtime: Runtime = request.app.state.runtime
    return runtime


RuntimeDep = Annotated[Runtime, Depends(get_runtime)]
ConnectionDep = Annotated[AsyncConnection, Depends(connection_dependency(get_runtime, "documents"))]
