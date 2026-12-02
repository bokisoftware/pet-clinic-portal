from datetime import date
from typing import Annotated, Final
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from insights.clinics.schemas import (
    ForecastResponse,
    NoShowStatsResponse,
    RetentionResponse,
    WeeklyAnomaliesResponse,
)
from insights.clinics.service import (
    clinic_forecast,
    clinic_no_show_stats,
    clinic_retention,
    clinic_weekly_report,
)
from insights.clinics.utils import (
    forecast_response,
    no_show_stats_response,
    retention_response,
    weekly_anomalies_response,
)
from insights.dependencies import ConnectionDep, RuntimeDep, ensure_clinic_access
from petportal_service.auth import Principal, require_roles
from petportal_service.errors import error_responses

router = APIRouter(prefix="/clinics", tags=["clinics"])


CLINIC_ERRORS: Final = error_responses(400, 401, 403, 503)


class DayRange:
    def __init__(
        self,
        since: Annotated[date | None, Query(alias="from", description="First clinic day counted")] = None,
        until: Annotated[date | None, Query(alias="to", description="Last clinic day counted")] = None,
    ) -> None:
        self.days = (since, until) if since is not None and until is not None else None


@router.get(
    "/{clinic_id}/forecast",
    summary="Appointments per day for the next 28 days with an 80% interval",
    responses=CLINIC_ERRORS,
)
async def get_clinic_forecast(
    clinic_id: UUID,
    principal: Annotated[Principal, Depends(require_roles("vet", "admin"))],
    runtime: RuntimeDep,
    connection: ConnectionDep,
) -> ForecastResponse:
    ensure_clinic_access(principal, clinic_id)
    return forecast_response(await clinic_forecast(connection, clinic_id, runtime.clock()))


@router.get(
    "/{clinic_id}/no-show-stats",
    summary="No-show rate overall, by weekday and lead time for the given days, and by month for 12 months",
    responses=CLINIC_ERRORS,
)
async def get_clinic_no_show_stats(
    clinic_id: UUID,
    principal: Annotated[Principal, Depends(require_roles("vet", "admin"))],
    runtime: RuntimeDep,
    connection: ConnectionDep,
    chosen: Annotated[DayRange, Depends()],
) -> NoShowStatsResponse:
    ensure_clinic_access(principal, clinic_id)
    return no_show_stats_response(
        await clinic_no_show_stats(connection, clinic_id, runtime.clock(), chosen.days)
    )


@router.get(
    "/{clinic_id}/retention",
    summary="Active and lapsed clients: seen in the last year, or seen 1-2 years ago with nothing booked",
    responses=CLINIC_ERRORS,
)
async def get_clinic_retention(
    clinic_id: UUID,
    principal: Annotated[Principal, Depends(require_roles("vet", "admin", "service"))],
    runtime: RuntimeDep,
    connection: ConnectionDep,
) -> RetentionResponse:
    ensure_clinic_access(principal, clinic_id)
    return retention_response(clinic_id, await clinic_retention(connection, clinic_id, runtime.clock()))


@router.get(
    "/{clinic_id}/weekly-anomalies",
    summary="Bookings, visits, no-shows and cancellations per week, and last week's unusual numbers",
    responses=CLINIC_ERRORS,
)
async def get_clinic_weekly_anomalies(
    clinic_id: UUID,
    principal: Annotated[Principal, Depends(require_roles("vet", "admin", "service"))],
    runtime: RuntimeDep,
    connection: ConnectionDep,
) -> WeeklyAnomaliesResponse:
    ensure_clinic_access(principal, clinic_id)
    return weekly_anomalies_response(await clinic_weekly_report(connection, clinic_id, runtime.clock()))
