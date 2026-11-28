from datetime import date
from typing import Any
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from insights.events.types import AppointmentStatus, Species, Urgency
from petportal_service.contracts.records import RecordKind


class InboundPayload(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="ignore", frozen=True)


class OutboundPayload(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid", frozen=True)

    def to_wire(self) -> dict[str, Any]:
        return self.model_dump(mode="json", by_alias=True)


class AppointmentData(InboundPayload):
    appointment_id: UUID
    clinic_id: UUID
    clinic_name: str | None = None
    clinic_timezone: str
    pet_id: UUID
    pet_name: str
    species: Species
    pet_birth_date: date | None
    owner_id: UUID
    owner_user_id: UUID
    vet_user_id: UUID
    starts_at: AwareDatetime
    ends_at: AwareDatetime
    booked_at: AwareDatetime
    status: AppointmentStatus
    reason: str
    urgency: Urgency | None


class RecordCreatedData(InboundPayload):
    record_id: UUID
    pet_id: UUID
    clinic_id: UUID
    owner_user_id: UUID
    kind: RecordKind
    occurred_at: AwareDatetime
    data: dict[str, Any]


class RecordDeletedData(InboundPayload):
    record_id: UUID
    pet_id: UUID
    clinic_id: UUID
    kind: RecordKind


class WeightAnomalyData(OutboundPayload):
    pet_id: UUID
    clinic_id: UUID
    owner_user_id: UUID
    latest_kg: float
    expected_kg: float
    delta_pct: float
    measured_at: AwareDatetime


class NoShowRiskData(OutboundPayload):
    appointment_id: UUID
    clinic_id: UUID
    vet_user_id: UUID
    starts_at: AwareDatetime
    probability: float = Field(ge=0, le=1)
