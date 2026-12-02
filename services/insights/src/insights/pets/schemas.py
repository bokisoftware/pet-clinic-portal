from datetime import datetime
from uuid import UUID

from insights.pets.weight_trend import WeightVerdict
from petportal_service.models import CamelModel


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
