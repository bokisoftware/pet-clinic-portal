from dataclasses import dataclass, field
from datetime import date
from typing import Any, Final, assert_never

from documents.pdfs.builders import (
    MODALITY,
    SECTIONS,
    SnippetPeople,
    TemplateSpec,
    clinic_zone,
    date_text,
    day_label,
    snippet_context,
    snippets,
    text,
)
from documents.upstream.schemas import (
    AllergyRecord,
    ImagingRecord,
    LabRecord,
    MedicationRecord,
    NoteRecord,
    ProcedureRecord,
    ReportData,
    ReportRecord,
    VaccinationRecord,
    VisitRecord,
    WeightRecord,
)
from petportal_service.contracts.records import MedicationData, VisitMedication

LAB_FLAGS: Final = {"high": "High", "low": "Low"}


@dataclass(frozen=True, slots=True)
class VisitLine:
    diagnosis: str
    follow_up: str | None


@dataclass(frozen=True, slots=True)
class MedicationLine:
    name: str
    dosage: str
    days: int | None


@dataclass(frozen=True, slots=True)
class VaccinationLine:
    vaccine: str
    next_due: str | None


@dataclass(frozen=True, slots=True)
class LabLine:
    test: str
    result: str
    range: str
    flag: str


@dataclass(frozen=True, slots=True)
class ImagingLine:
    title: str
    findings: str


@dataclass(frozen=True, slots=True)
class ProcedureLine:
    procedure: str
    notes: str


@dataclass(slots=True)
class RecordGroups:
    visits: list[VisitLine] = field(default_factory=list)
    summaries: list[str] = field(default_factory=list)
    medications: list[MedicationLine] = field(default_factory=list)
    vaccinations: list[VaccinationLine] = field(default_factory=list)
    labs: list[LabLine] = field(default_factory=list)
    imaging: list[ImagingLine] = field(default_factory=list)
    procedures: list[ProcedureLine] = field(default_factory=list)
    weights: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)


def medication_line(medication: MedicationData | VisitMedication) -> MedicationLine:
    return MedicationLine(name=medication.name, dosage=medication.dosage, days=medication.duration_days)


def add_visit(groups: RecordGroups, record: VisitRecord) -> None:
    groups.visits.append(VisitLine(record.data.diagnosis, date_text(record.data.follow_up_at)))
    groups.medications.extend(medication_line(item) for item in record.data.medications)
    if text(record.summary):
        groups.summaries.append(text(record.summary))


def add_lab(groups: RecordGroups, record: LabRecord) -> None:
    lab = record.data
    groups.labs.append(
        LabLine(
            test=lab.test,
            result=f"{lab.result} {text(lab.unit)}".strip(),
            range=text(lab.reference_range),
            flag=LAB_FLAGS.get(lab.flag or "", ""),
        )
    )


def allergy_note(record: AllergyRecord) -> str:
    reaction = text(record.data.reaction)
    return f"Allergic to {record.data.substance}" + (f": {reaction}" if reaction else "")


def add_record(groups: RecordGroups, record: ReportRecord) -> None:
    match record:
        case VisitRecord():
            add_visit(groups, record)
        case MedicationRecord():
            groups.medications.append(medication_line(record.data))
        case VaccinationRecord():
            groups.vaccinations.append(
                VaccinationLine(record.data.vaccine, date_text(record.data.next_due_at))
            )
        case LabRecord():
            add_lab(groups, record)
        case ImagingRecord():
            title = f"{MODALITY[record.data.modality]}, {record.data.region}"
            groups.imaging.append(ImagingLine(title, record.data.findings))
        case ProcedureRecord():
            groups.procedures.append(ProcedureLine(record.data.procedure, text(record.data.notes)))
        case WeightRecord():
            groups.weights.append(f"{record.data.kg} kg")
        case NoteRecord():
            groups.notes.append(record.data.text)
        case AllergyRecord():
            groups.notes.append(allergy_note(record))
        case _:
            assert_never(record)


def report_records(records: list[ReportRecord]) -> RecordGroups:
    groups = RecordGroups()
    for record in records:
        add_record(groups, record)
    return groups


def visit_time(data: ReportData) -> str:
    when = data.appointment.starts_at.astimezone(clinic_zone(data.clinic.timezone))
    return f"{when:%A} {day_label(when.date())}, {when:%H:%M}"


def pet_description(species: str, breed: str | None) -> str:
    return f"{species.capitalize()}, {breed}" if breed else species.capitalize()


async def report_context(data: ReportData, spec: TemplateSpec, today: date) -> dict[str, Any]:
    pet = data.pet
    people = SnippetPeople(
        pet=pet.name,
        species=pet.species,
        owner=data.owner.display_name,
        vet=data.vet.display_name,
        clinic=data.clinic.name,
    )
    intro, closing = await snippets(spec, snippet_context(people, today))
    return {
        "title": f"Visit report, {pet.name}",
        "heading": "Visit report",
        "visit": {
            "when": visit_time(data),
            "reason": data.appointment.reason,
            "triage_note": text(data.appointment.triage_note),
        },
        "pet": {
            "name": pet.name,
            "description": pet_description(pet.species, pet.breed),
            "microchip": text(pet.microchip),
        },
        "owner": {"name": data.owner.display_name},
        "vet": {"name": data.vet.display_name},
        "records": report_records(data.records),
        "intro": intro,
        "closing": closing,
        "sections": [section for section in spec.sections if section in SECTIONS["visit_report"]],
    }
