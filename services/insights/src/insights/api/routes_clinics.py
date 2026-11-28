from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Annotated, Final
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from insights.analytics.demand_forecast import INTERVAL_COVERAGE, METHOD, WEEKDAY_LABELS, forecast_demand
from insights.analytics.local_time import local_date
from insights.analytics.no_show_stats import RateBucket, no_show_stats
from insights.analytics.retention import retention
from insights.analytics.weekly_anomalies import WEEKS_SHOWN, weekly_report
from insights.api.access import ensure_clinic_access
from insights.api.dependencies import ConnectionDep, RuntimeDep
from insights.api.schemas import (
    DailyCountOut,
    ForecastDayOut,
    ForecastResponse,
    LapsedClientOut,
    NoShowStatsResponse,
    RateBucketOut,
    RetentionResponse,
    WeekCountsOut,
    WeekdayAverageOut,
    WeeklyAnomaliesResponse,
    WeeklyFindingOut,
)
from insights.db.repository import clinic_appointments, clinic_profile
from petportal_service.auth import Principal, require_roles
from petportal_service.errors import error_responses

router = APIRouter(prefix="/clinics", tags=["clinics"])

CLINIC_ERRORS: Final = error_responses(400, 401, 403, 503)
NO_TIMEZONE_YET: Final = "UTC"
WEEKLY_LOOKBACK: Final = timedelta(weeks=WEEKS_SHOWN + 2)


@dataclass(frozen=True, slots=True)
class ClinicFacts:
    name: str | None
    timezone: str | None

    @property
    def zone(self) -> str:
        return self.timezone or NO_TIMEZONE_YET


async def clinic_facts(connection: ConnectionDep, clinic_id: UUID) -> ClinicFacts:
    profile = await clinic_profile(connection, clinic_id)
    if profile is None:
        return ClinicFacts(name=None, timezone=None)
    return ClinicFacts(name=profile.name, timezone=profile.timezone)


def bucket_out(bucket: RateBucket) -> RateBucketOut:
    return RateBucketOut(
        label=bucket.label, finished=bucket.finished, no_shows=bucket.no_shows, rate=bucket.rate
    )


def buckets_out(buckets: Sequence[RateBucket]) -> list[RateBucketOut]:
    return [bucket_out(bucket) for bucket in buckets]


@router.get(
    "/{clinic_id}/forecast",
    response_model=ForecastResponse,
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
    clinic = await clinic_facts(connection, clinic_id)
    timezone = clinic.zone
    today = local_date(runtime.clock(), timezone)
    rows = await clinic_appointments(connection, clinic_id)
    demand = [row for row in rows if row.status != "cancelled"]
    days = Counter(local_date(row.starts_at, timezone) for row in demand)
    history = {day: count for day, count in days.items() if day < today}
    booked = {day: count for day, count in days.items() if day > today}
    forecast = forecast_demand(history, booked, today)
    return ForecastResponse(
        clinic_id=clinic_id,
        clinic_name=clinic.name,
        timezone=clinic.timezone,
        today=today,
        method=METHOD,
        interval=INTERVAL_COVERAGE,
        days=[
            ForecastDayOut(
                date=day.day,
                weekday=WEEKDAY_LABELS[day.day.weekday()],
                expected=day.expected,
                lower=day.lower,
                upper=day.upper,
                booked=day.booked,
            )
            for day in forecast.days
        ],
        weekday_averages=[
            WeekdayAverageOut(weekday=item.weekday, average=item.average)
            for item in forecast.weekday_averages
        ],
        actuals=[DailyCountOut(date=item.day, count=item.count) for item in forecast.actuals],
    )


class DayRange:
    def __init__(
        self,
        since: Annotated[date | None, Query(alias="from", description="First clinic day counted")] = None,
        until: Annotated[date | None, Query(alias="to", description="Last clinic day counted")] = None,
    ) -> None:
        self.days = (since, until) if since is not None and until is not None else None


@router.get(
    "/{clinic_id}/no-show-stats",
    response_model=NoShowStatsResponse,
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
    clinic = await clinic_facts(connection, clinic_id)
    rows = await clinic_appointments(connection, clinic_id)
    days = chosen.days
    stats = no_show_stats(rows, clinic.zone, local_date(runtime.clock(), clinic.zone), days)
    return NoShowStatsResponse(
        clinic_id=clinic_id,
        clinic_name=clinic.name,
        timezone=clinic.timezone,
        overall=bucket_out(stats.overall),
        by_weekday=buckets_out(stats.by_weekday),
        by_lead_time=buckets_out(stats.by_lead_time),
        by_month=buckets_out(stats.by_month),
    )


@router.get(
    "/{clinic_id}/retention",
    response_model=RetentionResponse,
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
    result = retention(await clinic_appointments(connection, clinic_id), runtime.clock())
    return RetentionResponse(
        clinic_id=clinic_id,
        active_clients=result.active_clients,
        lapsed_clients=result.lapsed_clients,
        lapsed_rate=result.lapsed_rate,
        lapsed=[
            LapsedClientOut(
                owner_user_id=client.owner_user_id,
                pet_ids=list(client.pet_ids),
                last_visit_at=client.last_visit_at,
                visits=client.visits,
            )
            for client in result.lapsed
        ],
    )


@router.get(
    "/{clinic_id}/weekly-anomalies",
    response_model=WeeklyAnomaliesResponse,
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
    clinic = await clinic_facts(connection, clinic_id)
    now = runtime.clock()
    rows = await clinic_appointments(connection, clinic_id, since=now - WEEKLY_LOOKBACK)
    report = weekly_report(rows, clinic.zone, local_date(now, clinic.zone))
    return WeeklyAnomaliesResponse(
        clinic_id=clinic_id,
        timezone=clinic.timezone,
        weeks=[
            WeekCountsOut(
                week_start=week.week_start,
                bookings=week.bookings,
                visits=week.visits,
                no_shows=week.no_shows,
                cancellations=week.cancellations,
            )
            for week in report.weeks
        ],
        findings=[
            WeeklyFindingOut(
                metric=finding.metric,
                week_start=finding.week_start,
                value=finding.value,
                expected=finding.expected,
                score=finding.score,
                direction=finding.direction,
            )
            for finding in report.findings
        ],
    )
