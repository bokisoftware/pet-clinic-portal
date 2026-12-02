from typing import Annotated
from uuid import UUID

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncConnection

from insights.runtime import Runtime
from petportal_service.auth import Principal
from petportal_service.dependencies import connection_dependency
from petportal_service.errors import forbidden, not_found


def can_see_appointment(principal: Principal, clinic_id: UUID) -> bool:
    return principal.role == "service" or principal.can_read_clinic(clinic_id)


def ensure_clinic_access(principal: Principal, clinic_id: UUID) -> None:
    if can_see_appointment(principal, clinic_id):
        return
    if principal.is_demo_admin:
        raise not_found("Clinic not found")
    raise forbidden("This clinic belongs to someone else")


def get_runtime(request: Request) -> Runtime:
    runtime: Runtime = request.app.state.runtime
    return runtime


RuntimeDep = Annotated[Runtime, Depends(get_runtime)]


ConnectionDep = Annotated[AsyncConnection, Depends(connection_dependency(get_runtime, "insights"))]
