from uuid import UUID

from petportal_service.auth import Principal
from petportal_service.errors import forbidden


def can_see_appointment(principal: Principal, clinic_id: UUID) -> bool:
    return principal.role == "service" or principal.can_read_clinic(clinic_id)


def ensure_clinic_access(principal: Principal, clinic_id: UUID) -> None:
    if not can_see_appointment(principal, clinic_id):
        raise forbidden("This clinic belongs to someone else")
