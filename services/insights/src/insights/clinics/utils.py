from collections.abc import Sequence
from uuid import UUID

from insights.clinics.demand_forecast import INTERVAL_COVERAGE, METHOD, WEEKDAY_LABELS
from insights.clinics.no_show_stats import RateBucket
from insights.clinics.retention import Retention
from insights.clinics.schemas import (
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
from insights.clinics.service import ClinicForecast, ClinicNoShowStats, ClinicWeeklyReport


def forecast_response(result: ClinicForecast) -> ForecastResponse:
    forecast = result.forecast
    return ForecastResponse(
        clinic_id=result.clinic.clinic_id,
        clinic_name=result.clinic.name,
        timezone=result.clinic.timezone,
        today=result.today,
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


def bucket_out(bucket: RateBucket) -> RateBucketOut:
    return RateBucketOut(
        label=bucket.label, finished=bucket.finished, no_shows=bucket.no_shows, rate=bucket.rate
    )


def buckets_out(buckets: Sequence[RateBucket]) -> list[RateBucketOut]:
    return [bucket_out(bucket) for bucket in buckets]


def no_show_stats_response(result: ClinicNoShowStats) -> NoShowStatsResponse:
    stats = result.stats
    return NoShowStatsResponse(
        clinic_id=result.clinic.clinic_id,
        clinic_name=result.clinic.name,
        timezone=result.clinic.timezone,
        overall=bucket_out(stats.overall),
        by_weekday=buckets_out(stats.by_weekday),
        by_lead_time=buckets_out(stats.by_lead_time),
        by_month=buckets_out(stats.by_month),
    )


def retention_response(clinic_id: UUID, result: Retention) -> RetentionResponse:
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


def weekly_anomalies_response(result: ClinicWeeklyReport) -> WeeklyAnomaliesResponse:
    return WeeklyAnomaliesResponse(
        clinic_id=result.clinic.clinic_id,
        timezone=result.clinic.timezone,
        weeks=[
            WeekCountsOut(
                week_start=week.week_start,
                bookings=week.bookings,
                visits=week.visits,
                no_shows=week.no_shows,
                cancellations=week.cancellations,
            )
            for week in result.report.weeks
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
            for finding in result.report.findings
        ],
    )
