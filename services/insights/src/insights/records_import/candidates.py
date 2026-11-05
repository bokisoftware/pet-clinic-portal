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


class WeightData(CandidateModel):
    kg: float = Field(gt=0, lt=1000)


class VaccinationData(CandidateModel):
    vaccine: NonEmptyText
    next_due_at: date | None = Field(default=None, alias="nextDueAt")


class MedicationData(CandidateModel):
    name: NonEmptyText
    dosage: NonEmptyText
    duration_days: int | None = Field(default=None, gt=0, le=3650, alias="durationDays")


class VisitData(CandidateModel):
    diagnosis: NonEmptyText
    medications: list[MedicationData] = Field(default_factory=list)
    follow_up_at: date | None = Field(default=None, alias="followUpAt")


class NoteData(CandidateModel):
    text: NonEmptyText


type ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
type LabFlag = Literal["low", "normal", "high"]
type ImagingModality = Literal["xray", "ultrasound", "ct", "mri", "other"]
type AllergySeverity = Literal["mild", "moderate", "severe"]


class LabData(CandidateModel):
    test: ShortText
    result: ShortText
    unit: ShortText | None = None
    reference_range: ShortText | None = Field(default=None, alias="referenceRange")
    flag: LabFlag | None = None


class ImagingData(CandidateModel):
    modality: ImagingModality = "other"
    region: ShortText
    findings: NonEmptyText


class ProcedureData(CandidateModel):
    procedure: ShortText
    notes: NonEmptyText | None = None


class AllergyData(CandidateModel):
    substance: ShortText
    reaction: ShortText | None = None
    severity: AllergySeverity = "moderate"


class WeightCandidate(CandidateModel):
    kind: Literal["weight"]
    occurred_at: date = Field(alias="occurredAt")
    data: WeightData


class VaccinationCandidate(CandidateModel):
    kind: Literal["vaccination"]
    occurred_at: date = Field(alias="occurredAt")
    data: VaccinationData


class MedicationCandidate(CandidateModel):
    kind: Literal["medication"]
    occurred_at: date = Field(alias="occurredAt")
    data: MedicationData


class VisitCandidate(CandidateModel):
    kind: Literal["visit"]
    occurred_at: date = Field(alias="occurredAt")
    data: VisitData


class NoteCandidate(CandidateModel):
    kind: Literal["note"]
    occurred_at: date = Field(alias="occurredAt")
    data: NoteData


class LabCandidate(CandidateModel):
    kind: Literal["lab"]
    occurred_at: date = Field(alias="occurredAt")
    data: LabData


class ImagingCandidate(CandidateModel):
    kind: Literal["imaging"]
    occurred_at: date = Field(alias="occurredAt")
    data: ImagingData


class ProcedureCandidate(CandidateModel):
    kind: Literal["procedure"]
    occurred_at: date = Field(alias="occurredAt")
    data: ProcedureData


class AllergyCandidate(CandidateModel):
    kind: Literal["allergy"]
    occurred_at: date = Field(alias="occurredAt")
    data: AllergyData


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


def strict_date(value: Any) -> bool:
    return isinstance(value, str) and len(value) == 10 and value[4] == "-" and value[7] == "-"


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
