from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from insights.analytics.no_show_model import RiskLevel
from insights.analytics.weight_trend import WeightVerdict
from insights.records_import.candidates import RecordCandidate

type ServiceStatus = Literal["ok", "degraded", "down"]
type DatabaseStatus = Literal["up", "down"]
type RiskFallback = Literal["clinic_base_rate"]
type AnomalyMetric = Literal["bookings", "visits", "no_shows", "cancellations"]
type AnomalyDirection = Literal["up", "down"]


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class KafkaHealth(CamelModel):
    state: str
    last_error: str | None
    processed: int
    skipped: int
    duplicates: int


class HealthResponse(CamelModel):
    status: ServiceStatus
    database: DatabaseStatus
    kafka: KafkaHealth
    model_trained: bool
    outbox_pending: int | None


class Factor(CamelModel):
    feature: str
    contribution: float


class AppointmentRisk(CamelModel):
    appointment_id: UUID
    probability: float
    level: RiskLevel
    top_factors: list[Factor]


class WeightPointOut(CamelModel):
    measured_at: datetime
    kg: float


class WeightTrendResponse(CamelModel):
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


class ModelResponse(CamelModel):
    trained: bool
    trained_at: datetime | None
    rows: int | None
    holdout_rows: int | None
    auc: float | None
    positive_rate: float | None
    features: list[str]
    fallback: RiskFallback | None
    global_prior: float
    untrained_reason: str | None


class ExtractResponse(CamelModel):
    records: list[RecordCandidate]
    dropped: int
    source_chars: int
    truncated: bool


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
