from datetime import datetime
from typing import Literal

from petportal_service.models import CamelModel

type RiskFallback = Literal["clinic_base_rate"]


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
