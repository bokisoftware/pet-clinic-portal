import re
from datetime import date
from typing import Annotated, Any, Final, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, TypeAdapter, ValidationError

from petportal_service.json_schema import optional_fields_not_null

type NonEmptyText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


class CandidateModel(BaseModel):
    model_config = ConfigDict(
        extra="ignore",
        populate_by_name=True,
        json_schema_extra=optional_fields_not_null,
        json_schema_serialization_defaults_required=True,
    )


class ExtractedWeight(CandidateModel):
    kg: float = Field(gt=0, lt=1000)


class ExtractedVaccination(CandidateModel):
    vaccine: NonEmptyText
    next_due_at: date | None = Field(default=None, alias="nextDueAt")


class ExtractedMedication(CandidateModel):
    name: NonEmptyText
    dosage: NonEmptyText
    duration_days: int | None = Field(default=None, gt=0, le=3650, alias="durationDays")


class ExtractedVisit(CandidateModel):
    diagnosis: NonEmptyText
    medications: list[ExtractedMedication] = Field(default_factory=list)
    follow_up_at: date | None = Field(default=None, alias="followUpAt")


class ExtractedNote(CandidateModel):
    text: NonEmptyText


type ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


type LabFlag = Literal["low", "normal", "high"]


type ImagingModality = Literal["xray", "ultrasound", "ct", "mri", "other"]


type AllergySeverity = Literal["mild", "moderate", "severe"]


class ExtractedLab(CandidateModel):
    test: ShortText
    result: ShortText
    unit: ShortText | None = None
    reference_range: ShortText | None = Field(default=None, alias="referenceRange")
    flag: LabFlag | None = None


class ExtractedImaging(CandidateModel):
    modality: ImagingModality = "other"
    region: ShortText
    findings: NonEmptyText


class ExtractedProcedure(CandidateModel):
    procedure: ShortText
    notes: NonEmptyText | None = None


class ExtractedAllergy(CandidateModel):
    substance: ShortText
    reaction: ShortText | None = None
    severity: AllergySeverity = "moderate"


class WeightCandidate(CandidateModel):
    kind: Literal["weight"]
    occurred_at: date = Field(alias="occurredAt")
    data: ExtractedWeight


class VaccinationCandidate(CandidateModel):
    kind: Literal["vaccination"]
    occurred_at: date = Field(alias="occurredAt")
    data: ExtractedVaccination


class MedicationCandidate(CandidateModel):
    kind: Literal["medication"]
    occurred_at: date = Field(alias="occurredAt")
    data: ExtractedMedication


class VisitCandidate(CandidateModel):
    kind: Literal["visit"]
    occurred_at: date = Field(alias="occurredAt")
    data: ExtractedVisit


class NoteCandidate(CandidateModel):
    kind: Literal["note"]
    occurred_at: date = Field(alias="occurredAt")
    data: ExtractedNote


class LabCandidate(CandidateModel):
    kind: Literal["lab"]
    occurred_at: date = Field(alias="occurredAt")
    data: ExtractedLab


class ImagingCandidate(CandidateModel):
    kind: Literal["imaging"]
    occurred_at: date = Field(alias="occurredAt")
    data: ExtractedImaging


class ProcedureCandidate(CandidateModel):
    kind: Literal["procedure"]
    occurred_at: date = Field(alias="occurredAt")
    data: ExtractedProcedure


class AllergyCandidate(CandidateModel):
    kind: Literal["allergy"]
    occurred_at: date = Field(alias="occurredAt")
    data: ExtractedAllergy


type RecordCandidate = Annotated[
    WeightCandidate
    | VaccinationCandidate
    | MedicationCandidate
    | VisitCandidate
    | NoteCandidate
    | LabCandidate
    | ImagingCandidate
    | ProcedureCandidate
    | AllergyCandidate,
    Field(discriminator="kind"),
]


candidate_adapter: TypeAdapter[RecordCandidate] = TypeAdapter(RecordCandidate)


ISO_DATE: Final = re.compile(r"\d{4}-\d{2}-\d{2}")


def strict_date(value: Any) -> bool:
    return isinstance(value, str) and ISO_DATE.fullmatch(value) is not None


def parse_candidate(raw: Any) -> RecordCandidate | None:
    if not isinstance(raw, dict) or not strict_date(raw.get("occurredAt")):
        return None
    try:
        return candidate_adapter.validate_python(raw)
    except ValidationError:
        return None


def candidate_to_wire(candidate: RecordCandidate) -> dict[str, Any]:
    return candidate.model_dump(mode="json", by_alias=True, exclude_none=True)


CANDIDATE_RESPONSE_SCHEMA: Final[dict[str, Any]] = {
    "type": "object",
    "additionalProperties": False,
    "required": ["records"],
    "properties": {
        "records": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["kind", "occurredAt", "data"],
                "properties": {
                    "kind": {
                        "type": "string",
                        "enum": [
                            "weight",
                            "vaccination",
                            "medication",
                            "visit",
                            "note",
                            "lab",
                            "imaging",
                            "procedure",
                            "allergy",
                        ],
                    },
                    "occurredAt": {"type": "string", "pattern": "^[0-9]{4}-[0-9]{2}-[0-9]{2}$"},
                    "data": {"type": "object"},
                },
            },
        }
    },
}
