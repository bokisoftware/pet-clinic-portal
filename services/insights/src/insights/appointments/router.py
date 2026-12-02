from typing import Annotated, Final
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from insights.appointments.schemas import AppointmentRisk, Factor
from insights.appointments.service import RiskAssessment, assess_appointments
from insights.dependencies import ConnectionDep, RuntimeDep, can_see_appointment
from petportal_service.auth import Principal, require_roles
from petportal_service.errors import bad_request, error_responses


def risk_out(item: RiskAssessment) -> AppointmentRisk:
    return AppointmentRisk(
        appointment_id=item.appointment.appointment_id,
        probability=item.probability,
        level=item.level,
        top_factors=[Factor(feature=f.feature, contribution=f.contribution) for f in item.top_factors],
    )


MAX_IDS: Final = 200


router = APIRouter(prefix="/appointments", tags=["appointments"])


def parse_ids(raw: str) -> list[UUID]:
    parts = [part.strip() for part in raw.split(",") if part.strip()]
    if not parts:
        raise bad_request("ids: at least one appointment id is required")
    if len(parts) > MAX_IDS:
        raise bad_request(f"ids: at most {MAX_IDS} appointment ids per request")
    try:
        parsed = [UUID(part) for part in parts]
    except ValueError as error:
        raise bad_request("ids: every id must be a UUID") from error
    return list(dict.fromkeys(parsed))


@router.get(
    "/risk",
    summary="No-show probability for appointments (unknown ids are omitted)",
    responses=error_responses(400, 401, 403, 503),
)
async def list_appointment_risks(
    ids: Annotated[str, Query(description="Comma-separated appointment ids")],
    principal: Annotated[Principal, Depends(require_roles("vet", "admin", "service"))],
    runtime: RuntimeDep,
    connection: ConnectionDep,
) -> list[AppointmentRisk]:
    assessments = await assess_appointments(connection, runtime.registry, parse_ids(ids), runtime.clock())
    return [
        risk_out(item) for item in assessments if can_see_appointment(principal, item.appointment.clinic_id)
    ]
