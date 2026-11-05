from uuid import UUID

from petportal_service.auth import Principal
from petportal_service.errors import forbidden


def ensure_reader(principal: Principal, clinic_id: UUID) -> None:
    if not principal.can_read_clinic(clinic_id):
        raise forbidden("This clinic belongs to someone else")


def ensure_editor(principal: Principal, clinic_id: UUID) -> None:
    if not principal.is_vet_of(clinic_id):
        raise forbidden("Only the clinic's vets change its documents")
