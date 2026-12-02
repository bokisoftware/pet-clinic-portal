from uuid import UUID

from insights.no_show_model.model import RiskLevel
from petportal_service.models import CamelModel


class Factor(CamelModel):
    feature: str
    contribution: float


class AppointmentRisk(CamelModel):
    appointment_id: UUID
    probability: float
    level: RiskLevel
    top_factors: list[Factor]
