from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import Field

from petportal_service.models import CamelModel

type AnomalyMetric = Literal["bookings", "visits", "no_shows", "cancellations"]


type AnomalyDirection = Literal["up", "down"]


class ForecastDayOut(CamelModel):
    date: date
    weekday: str
    expected: float
    lower: float
    upper: float
    booked: int


class WeekdayAverageOut(CamelModel):
    weekday: str
    average: float


class DailyCountOut(CamelModel):
    date: date
    count: int


class ForecastResponse(CamelModel):
    clinic_id: UUID
    clinic_name: str | None
    timezone: str | None = Field(description="The clinic's time zone; null until its first appointment.")
    today: date
    method: str
    interval: float
    days: list[ForecastDayOut]
    weekday_averages: list[WeekdayAverageOut]
    actuals: list[DailyCountOut]


class RateBucketOut(CamelModel):
    label: str
    finished: int
    no_shows: int
    rate: float | None


class NoShowStatsResponse(CamelModel):
    clinic_id: UUID
    clinic_name: str | None
    timezone: str | None = Field(description="The clinic's time zone; null until its first appointment.")
    overall: RateBucketOut
    by_weekday: list[RateBucketOut]
    by_lead_time: list[RateBucketOut]
    by_month: list[RateBucketOut]


class LapsedClientOut(CamelModel):
    owner_user_id: UUID
    pet_ids: list[UUID]
    last_visit_at: datetime
    visits: int


class RetentionResponse(CamelModel):
    clinic_id: UUID
    active_clients: int
    lapsed_clients: int
    lapsed_rate: float | None
    lapsed: list[LapsedClientOut]


class WeekCountsOut(CamelModel):
    week_start: date
    bookings: int
    visits: int
    no_shows: int
    cancellations: int


class WeeklyFindingOut(CamelModel):
    metric: AnomalyMetric
    week_start: date
    value: int
    expected: float
    score: float
    direction: AnomalyDirection


class WeeklyAnomaliesResponse(CamelModel):
    clinic_id: UUID
    timezone: str | None = Field(description="The clinic's time zone; null until its first appointment.")
    weeks: list[WeekCountsOut]
    findings: list[WeeklyFindingOut]
