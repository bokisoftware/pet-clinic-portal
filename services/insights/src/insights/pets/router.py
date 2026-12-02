from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from insights.dependencies import ConnectionDep
from insights.pets.schemas import WeightTrendResponse
from insights.pets.service import pet_weight_trend
from insights.pets.utils import weight_trend_response
from petportal_service.auth import Principal, require_roles
from petportal_service.errors import error_responses

router = APIRouter(prefix="/pets", tags=["pets"])


@router.get(
    "/{pet_id}/weight-trend",
    summary="Robust weight trend, anomaly flag and 90-day projection for a pet",
    responses=error_responses(400, 401, 403, 404, 503),
)
async def get_pet_weight_trend(
    pet_id: UUID,
    principal: Annotated[Principal, Depends(require_roles("owner", "vet", "admin"))],
    connection: ConnectionDep,
) -> WeightTrendResponse:
    return weight_trend_response(pet_id, await pet_weight_trend(connection, principal, pet_id))
