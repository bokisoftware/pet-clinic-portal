from __future__ import annotations

from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, Field


class MedicationData(BaseModel):
    name: Annotated[str, Field(max_length=120, min_length=1)]
    dosage: Annotated[str, Field(max_length=200, min_length=1)]
    duration_days: Annotated[int | None, Field(alias="durationDays", ge=1, le=3650)] = None


class NoteData(BaseModel):
    text: Annotated[str, Field(max_length=2000, min_length=1)]
    shared: Annotated[bool | None, Field(description="A clinic note the pet owner may read")] = None


class ProcedureData(BaseModel):
    procedure: Annotated[str, Field(max_length=160, min_length=1)]
    notes: Annotated[str | None, Field(max_length=2000)] = None


class VaccinationData(BaseModel):
    vaccine: Annotated[str, Field(max_length=120, min_length=1)]
    next_due_at: Annotated[date | None, Field(alias="nextDueAt")] = None


class VisitMedication(BaseModel):
    name: Annotated[str, Field(max_length=120, min_length=1)]
    dosage: Annotated[str, Field(max_length=200, min_length=1)]
    duration_days: Annotated[int | None, Field(alias="durationDays", ge=1, le=3650)] = None


class WeightData(BaseModel):
    kg: Annotated[float, Field(gt=0.0, le=500.0)]


class AllergyData(BaseModel):
    substance: Annotated[str, Field(max_length=120, min_length=1)]
    reaction: Annotated[str | None, Field(max_length=200)] = None
    severity: Literal["mild", "moderate", "severe"]


class ImagingData(BaseModel):
    modality: Literal["xray", "ultrasound", "ct", "mri", "other"]
    region: Annotated[str, Field(max_length=120, min_length=1)]
    findings: Annotated[str, Field(max_length=2000, min_length=1)]


class LabData(BaseModel):
    test: Annotated[str, Field(max_length=120, min_length=1)]
    result: Annotated[str, Field(max_length=200, min_length=1)]
    unit: Annotated[str | None, Field(max_length=40)] = None
    reference_range: Annotated[str | None, Field(alias="referenceRange", max_length=80)] = None
    flag: Literal["low", "normal", "high"] | None = None


class VisitData(BaseModel):
    diagnosis: Annotated[str, Field(max_length=500, min_length=1)]
    medications: Annotated[list[VisitMedication], Field(max_length=20)]
    follow_up_at: Annotated[date | None, Field(alias="followUpAt")] = None


type RecordKind = Literal[
    "visit", "note", "vaccination", "medication", "lab", "imaging", "procedure", "weight", "allergy"
]
