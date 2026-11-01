from uuid import UUID

from insights.api.auth import Principal
from insights.api.errors import forbidden


def ensure_clinic_access(principal: Principal, clinic_id: UUID) -> None:
    if principal.role in ("admin", "service") or principal.is_vet_of(clinic_id):
        return
    raise forbidden("This clinic belongs to someone else")


def can_see_pet(principal: Principal, clinic_id: UUID, owner_user_id: UUID) -> bool:
    return principal.role == "admin" or principal.is_vet_of(clinic_id) or principal.owns(owner_user_id)


def can_see_appointment(principal: Principal, clinic_id: UUID) -> bool:
    return principal.role in ("admin", "service") or principal.is_vet_of(clinic_id)
