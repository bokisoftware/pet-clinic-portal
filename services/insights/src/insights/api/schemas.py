from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from insights.analytics.no_show_model import RiskLevel
from insights.analytics.weight_trend import WeightVerdict


class ApiModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class KafkaHealth(ApiModel):
    state: str
    last_error: str | None
    processed: int
    skipped: int
    duplicates: int


class HealthResponse(ApiModel):
    status: Literal["ok", "degraded", "down"]
    database: Literal["up", "down"]
    kafka: KafkaHealth
    model_trained: bool
    outbox_pending: int | None


class Factor(ApiModel):
    feature: str
    contribution: float


class AppointmentRisk(ApiModel):
    appointment_id: UUID
    probability: float
    level: RiskLevel
    top_factors: list[Factor]


class WeightPointOut(ApiModel):
    measured_at: datetime
    kg: float


class WeightTrendResponse(ApiModel):
    pet_id: UUID
    points: int
    history: list[WeightPointOut]
    slope_kg_per_month: float | None
    slope_pct_per_month: float | None
    last_kg: float | None
    last_measured_at: datetime | None
    expected_kg: float | None
    delta_pct: float | None
    anomaly: bool
    projection: list[WeightPointOut]
    verdict: WeightVerdict | None


class ForecastDayOut(ApiModel):
    date: date
    weekday: str
    expected: float
    lower: float
    upper: float
    booked: int


class WeekdayAverageOut(ApiModel):
    weekday: str
    average: float


class DailyCountOut(ApiModel):
    date: date
    count: int


class ForecastResponse(ApiModel):
    clinic_id: UUID
    clinic_name: str | None
    timezone: str
    today: date
    method: str
    interval: float
    days: list[ForecastDayOut]
    weekday_averages: list[WeekdayAverageOut]
    actuals: list[DailyCountOut]


class RateBucketOut(ApiModel):
    label: str
    finished: int
    no_shows: int
    rate: float | None


class NoShowStatsResponse(ApiModel):
    clinic_id: UUID
    clinic_name: str | None
    timezone: str
    overall: RateBucketOut
    by_weekday: list[RateBucketOut]
    by_lead_time: list[RateBucketOut]
    by_month: list[RateBucketOut]


class ModelResponse(ApiModel):
    trained: bool
    trained_at: datetime | None
    rows: int | None
    holdout_rows: int | None
    auc: float | None
    positive_rate: float | None
    features: list[str]
    fallback: Literal["clinic_base_rate"] | None
    global_prior: float
    untrained_reason: str | None


class ExtractResponse(ApiModel):
    records: list[dict[str, object]]
    dropped: int
    source_chars: int
    truncated: bool


class LapsedClientOut(ApiModel):
    owner_user_id: UUID
    pet_ids: list[UUID]
    last_visit_at: datetime
    visits: int


class RetentionResponse(ApiModel):
    clinic_id: UUID
    active_clients: int
    lapsed_clients: int
    lapsed_rate: float | None
    lapsed: list[LapsedClientOut]


class WeekCountsOut(ApiModel):
    week_start: date
    bookings: int
    visits: int
    no_shows: int
    cancellations: int


class WeeklyFindingOut(ApiModel):
    metric: Literal["bookings", "visits", "no_shows", "cancellations"]
    week_start: date
    value: int
    expected: float
    score: float
    direction: Literal["up", "down"]


class WeeklyAnomaliesResponse(ApiModel):
    clinic_id: UUID
    timezone: str
    weeks: list[WeekCountsOut]
    findings: list[WeeklyFindingOut]
