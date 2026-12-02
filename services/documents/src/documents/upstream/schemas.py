from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field

from petportal_service.contracts.billing import InvoiceDetailResponse
from petportal_service.contracts.records import (
    AllergyData,
    ImagingData,
    LabData,
    MedicationData,
    NoteData,
    ProcedureData,
    VaccinationData,
    VisitData,
    WeightData,
)
from petportal_service.models import CamelModel

type Invoice = InvoiceDetailResponse


class ReportAppointment(CamelModel):
    starts_at: datetime
    ends_at: datetime | None = None
    reason: str
    triage_note: str | None = None


class ReportClinic(CamelModel):
    id: UUID
    name: str
    address: str
    timezone: str


class ReportPet(CamelModel):
    id: UUID
    name: str
    species: str
    breed: str | None = None
    microchip: str | None = None


class ReportOwner(CamelModel):
    user_id: UUID
    display_name: str


class ReportVet(CamelModel):
    id: UUID
    display_name: str


class RecordBase(CamelModel):
    occurred_at: datetime
    summary: str | None = None


class VisitRecord(RecordBase):
    kind: Literal["visit"]
    data: VisitData


class MedicationRecord(RecordBase):
    kind: Literal["medication"]
    data: MedicationData


class VaccinationRecord(RecordBase):
    kind: Literal["vaccination"]
    data: VaccinationData


class LabRecord(RecordBase):
    kind: Literal["lab"]
    data: LabData


class ImagingRecord(RecordBase):
    kind: Literal["imaging"]
    data: ImagingData


class ProcedureRecord(RecordBase):
    kind: Literal["procedure"]
    data: ProcedureData


class WeightRecord(RecordBase):
    kind: Literal["weight"]
    data: WeightData


class NoteRecord(RecordBase):
    kind: Literal["note"]
    data: NoteData


class AllergyRecord(RecordBase):
    kind: Literal["allergy"]
    data: AllergyData


type ReportRecord = Annotated[
    VisitRecord
    | MedicationRecord
    | VaccinationRecord
    | LabRecord
    | ImagingRecord
    | ProcedureRecord
    | WeightRecord
    | NoteRecord
    | AllergyRecord,
    Field(discriminator="kind"),
]


class ReportData(CamelModel):
    appointment: ReportAppointment
    clinic: ReportClinic
    pet: ReportPet
    owner: ReportOwner
    vet: ReportVet
    records: list[ReportRecord]
