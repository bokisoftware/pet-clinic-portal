from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from documents.events.types import AppointmentStatus


class InboundPayload(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="ignore", frozen=True)


class AppointmentData(InboundPayload):
    appointment_id: UUID
    clinic_id: UUID
    clinic_name: str | None = None
    pet_id: UUID
    owner_user_id: UUID
    vet_user_id: UUID
    starts_at: AwareDatetime
    status: AppointmentStatus


class PetData(InboundPayload):
    pet_id: UUID
    clinic_id: UUID
    owner_user_id: UUID
    name: str
    species: str
    archived_at: AwareDatetime | None = None
