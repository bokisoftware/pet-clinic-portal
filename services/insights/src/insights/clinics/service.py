from collections import Counter
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Final
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncConnection

from insights.clinics.demand_forecast import DemandForecast, forecast_demand
from insights.clinics.local_time import local_date
from insights.clinics.no_show_stats import NoShowStats, no_show_stats
from insights.clinics.retention import Retention, retention
from insights.clinics.weekly_anomalies import WEEKS_SHOWN, WeeklyReport, weekly_report
from insights.repository import clinic_appointments, clinic_profile

NO_TIMEZONE_YET: Final = "UTC"


WEEKLY_LOOKBACK: Final = timedelta(weeks=WEEKS_SHOWN + 2)


@dataclass(frozen=True, slots=True)
class ClinicFacts:
    clinic_id: UUID
    name: str | None
    timezone: str | None

    @property
    def zone(self) -> str:
        return self.timezone or NO_TIMEZONE_YET


@dataclass(frozen=True, slots=True)
class ClinicForecast:
    clinic: ClinicFacts
    today: date
    forecast: DemandForecast


@dataclass(frozen=True, slots=True)
class ClinicNoShowStats:
    clinic: ClinicFacts
    stats: NoShowStats


@dataclass(frozen=True, slots=True)
class ClinicWeeklyReport:
    clinic: ClinicFacts
    report: WeeklyReport


async def clinic_facts(connection: AsyncConnection, clinic_id: UUID) -> ClinicFacts:
    profile = await clinic_profile(connection, clinic_id)
    if profile is None:
        return ClinicFacts(clinic_id=clinic_id, name=None, timezone=None)
    return ClinicFacts(clinic_id=clinic_id, name=profile.name, timezone=profile.timezone)


async def clinic_forecast(connection: AsyncConnection, clinic_id: UUID, now: datetime) -> ClinicForecast:
    clinic = await clinic_facts(connection, clinic_id)
    today = local_date(now, clinic.zone)
    rows = await clinic_appointments(connection, clinic_id)
    days = Counter(local_date(row.starts_at, clinic.zone) for row in rows if row.status != "cancelled")
    history = {day: count for day, count in days.items() if day < today}
    booked = {day: count for day, count in days.items() if day > today}
    return ClinicForecast(clinic=clinic, today=today, forecast=forecast_demand(history, booked, today))


async def clinic_no_show_stats(
    connection: AsyncConnection, clinic_id: UUID, now: datetime, days: tuple[date, date] | None
) -> ClinicNoShowStats:
    clinic = await clinic_facts(connection, clinic_id)
    rows = await clinic_appointments(connection, clinic_id)
    return ClinicNoShowStats(
        clinic=clinic, stats=no_show_stats(rows, clinic.zone, local_date(now, clinic.zone), days)
    )


async def clinic_retention(connection: AsyncConnection, clinic_id: UUID, now: datetime) -> Retention:
    return retention(await clinic_appointments(connection, clinic_id), now)


async def clinic_weekly_report(
    connection: AsyncConnection, clinic_id: UUID, now: datetime
) -> ClinicWeeklyReport:
    clinic = await clinic_facts(connection, clinic_id)
    rows = await clinic_appointments(connection, clinic_id, since=now - WEEKLY_LOOKBACK)
    return ClinicWeeklyReport(
        clinic=clinic, report=weekly_report(rows, clinic.zone, local_date(now, clinic.zone))
    )
