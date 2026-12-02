from typing import Annotated
from uuid import UUID

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncConnection

from documents.runtime import Runtime
from petportal_service.auth import Principal
from petportal_service.dependencies import connection_dependency
from petportal_service.errors import forbidden, not_found


def ensure_reader(principal: Principal, clinic_id: UUID) -> None:
    if principal.can_read_clinic(clinic_id):
        return
    if principal.is_demo_admin:
        raise not_found("Clinic not found")
    raise forbidden("This clinic belongs to someone else")


def ensure_editor(principal: Principal, clinic_id: UUID) -> None:
    if not principal.is_vet_of(clinic_id):
        raise forbidden("Only the clinic's vets change its documents")


def get_runtime(request: Request) -> Runtime:
    runtime: Runtime = request.app.state.runtime
    return runtime


RuntimeDep = Annotated[Runtime, Depends(get_runtime)]


ConnectionDep = Annotated[AsyncConnection, Depends(connection_dependency(get_runtime, "documents"))]
