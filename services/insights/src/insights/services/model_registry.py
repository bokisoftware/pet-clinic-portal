from dataclasses import dataclass, field
from uuid import UUID

from insights.analytics.no_show_features import GLOBAL_NO_SHOW_PRIOR
from insights.analytics.no_show_model import InsufficientData, TrainedModel


@dataclass
class ModelRegistry:
    model: TrainedModel | None = None
    base_rates: dict[UUID, float] = field(default_factory=dict)
    last_insufficient: InsufficientData | None = None

    def base_rate(self, clinic_id: UUID) -> float:
        return self.base_rates.get(clinic_id, GLOBAL_NO_SHOW_PRIOR)
