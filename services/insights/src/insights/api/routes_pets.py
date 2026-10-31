from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from insights.analytics.weight_trend import WeightPoint, weight_trend
from insights.api.access import can_see_pet
from insights.api.auth import Principal, require_roles
from insights.api.dependencies import ConnectionDep
from insights.api.errors import error_responses, not_found
from insights.api.schemas import WeightPointOut, WeightTrendResponse
from insights.db.repository import latest_pet_appointment, pet_weights

router = APIRouter(prefix="/pets", tags=["pets"])


def points_out(points: tuple[WeightPoint, ...]) -> list[WeightPointOut]:
    return [WeightPointOut(measured_at=point.measured_at, kg=point.kg) for point in points]


@router.get(
    "/{pet_id}/weight-trend",
    response_model=WeightTrendResponse,
    summary="Robust weight trend, anomaly flag and 90-day projection for a pet",
    responses=error_responses(400, 401, 403, 404, 503),
)
async def pet_weight_trend(
    pet_id: UUID,
    principal: Annotated[Principal, Depends(require_roles("owner", "vet", "admin"))],
    connection: ConnectionDep,
) -> WeightTrendResponse:
    rows = await pet_weights(connection, pet_id)
    if rows:
        clinic_id, owner_user_id = rows[-1].clinic_id, rows[-1].owner_user_id
    else:
        appointment = await latest_pet_appointment(connection, pet_id)
        if appointment is None:
            raise not_found("Pet not found")
        clinic_id, owner_user_id = appointment.clinic_id, appointment.owner_user_id
    if not can_see_pet(principal, clinic_id, owner_user_id):
        raise not_found("Pet not found")
    trend = weight_trend([WeightPoint(measured_at=row.measured_at, kg=row.kg) for row in rows])
    expectation = trend.expectation
    return WeightTrendResponse(
        pet_id=pet_id,
        points=len(trend.history),
        history=points_out(trend.history),
        slope_kg_per_month=trend.slope_kg_per_month,
        slope_pct_per_month=trend.slope_pct_per_month,
        last_kg=trend.last.kg if trend.last else None,
        last_measured_at=trend.last.measured_at if trend.last else None,
        expected_kg=expectation.expected_kg if expectation else None,
        delta_pct=expectation.delta_pct if expectation else None,
        anomaly=expectation.anomaly if expectation else False,
        projection=points_out(trend.projection),
        verdict=trend.verdict,
    )
