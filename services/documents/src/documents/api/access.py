from uuid import UUID

from petportal_service.auth import Principal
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
