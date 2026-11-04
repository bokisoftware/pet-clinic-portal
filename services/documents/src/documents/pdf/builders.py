from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, date, datetime
from typing import Any, Final, Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from markupsafe import Markup

from documents.pdf.render import Letterhead
from documents.pdf.snippets import render_snippets

type TemplateKind = Literal["visit_report", "invoice"]
type TemplateSection = Literal[
    "reason",
    "visit",
    "summary",
    "medications",
    "vaccinations",
    "labs",
    "imaging",
    "procedures",
    "weights",
    "notes",
    "lines",
    "payment",
]

SECTIONS: Final[dict[TemplateKind, tuple[TemplateSection, ...]]] = {
    "visit_report": (
        "reason",
        "visit",
        "summary",
        "medications",
        "vaccinations",
        "labs",
        "imaging",
        "procedures",
        "weights",
        "notes",
    ),
    "invoice": ("lines", "payment"),
}

TEMPLATE_FILES: Final[dict[TemplateKind, str]] = {
    "visit_report": "report.html.j2",
    "invoice": "invoice.html.j2",
}
PLACEHOLDER_CLINIC_NAME: Final = "Your clinic"
DEFAULT_CURRENCY: Final = "EUR"
DEFAULT_PAYMENT_METHOD: Final = "card"
FALLBACK_TIMEZONE: Final = "UTC"
MAX_ADDRESS_LINES: Final = 4

MODALITY: Final = {"xray": "X-ray", "ultrasound": "Ultrasound", "ct": "CT", "mri": "MRI", "other": "Imaging"}


@dataclass(frozen=True, slots=True)
class TemplateSpec:
    name: str
    intro: str
    closing: str
    sections: tuple[str, ...]


BUILT_IN: Final[dict[TemplateKind, TemplateSpec]] = {
    "visit_report": TemplateSpec(
        name="Standard visit report",
        intro="Thank you for bringing {{ pet.name }} to {{ clinic.name }}. This is a summary of the visit.",
        closing="If anything changes or you have questions, message us in the portal.\n\n{{ vet.name }}",
        sections=SECTIONS["visit_report"],
    ),
    "invoice": TemplateSpec(
        name="Standard invoice",
        intro="",
        closing="Thank you for trusting {{ clinic.name }} with {{ pet.name }}.",
        sections=SECTIONS["invoice"],
    ),
}


def spec_from_row(row: dict[str, Any]) -> TemplateSpec:
    return TemplateSpec(
        name=str(row["name"]),
        intro=str(row["intro"]),
        closing=str(row["closing"]),
        sections=tuple(str(section) for section in row["sections"]),
    )


def day_label(value: date) -> str:
    return f"{value.day} {value:%b %Y}"


def parse_date(value: Any) -> date | None:
    if not isinstance(value, str) or not value:
        return None
    try:
        return date.fromisoformat(value[:10])
    except ValueError:
        return None


def parse_instant(value: Any) -> datetime | None:
    if not isinstance(value, str) or not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=UTC)


def date_text(value: Any) -> str | None:
    parsed = parse_date(value)
    return day_label(parsed) if parsed else None


def money(cents: Any, currency: str) -> str:
    amount = int(cents) / 100 if isinstance(cents, int | float) else 0.0
    return f"{currency} {amount:,.2f}"


def text(value: Any) -> str:
    return value.strip() if isinstance(value, str) else ""


def letterhead_with_defaults(saved: Letterhead | None, clinic_name: str, address: str) -> Letterhead:
    if saved is not None:
        return saved
    lines = [line.strip() for line in address.split(",") if line.strip()][:MAX_ADDRESS_LINES]
    return Letterhead(clinic_name=clinic_name, address_lines=lines)


def snippet_context(pet: str, species: str, owner: str, vet: str, clinic: str, today: date) -> dict[str, Any]:
    return {
        "pet": {"name": pet, "species": species},
        "owner": {"name": owner},
        "vet": {"name": vet},
        "clinic": {"name": clinic},
        "date": day_label(today),
    }


async def snippets(spec: TemplateSpec, context: dict[str, Any]) -> tuple[Markup, Markup]:
    intro, closing = await render_snippets([spec.intro, spec.closing], context)
    return intro, closing


type RecordGroups = dict[str, list[Any]]
type RecordCollector = Callable[[RecordGroups, dict[str, Any], dict[str, Any]], None]

RECORD_GROUPS: Final = (
    "visits",
    "summaries",
    "medications",
    "vaccinations",
    "labs",
    "imaging",
    "procedures",
    "weights",
    "notes",
)
LAB_FLAGS: Final = {"high": "High", "low": "Low"}


def medication_line(data: Any) -> dict[str, Any]:
    fields: dict[str, Any] = data if isinstance(data, dict) else {}
    return {
        "name": text(fields.get("name")),
        "dosage": text(fields.get("dosage")),
        "days": fields.get("durationDays"),
    }


def collect_visit(groups: RecordGroups, record: dict[str, Any], data: dict[str, Any]) -> None:
    groups["visits"].append(
        {"diagnosis": text(data.get("diagnosis")), "follow_up": date_text(data.get("followUpAt"))}
    )
    groups["medications"].extend(medication_line(item) for item in data.get("medications") or [])
    if text(record.get("summary")):
        groups["summaries"].append(text(record.get("summary")))


def collect_medication(groups: RecordGroups, _: dict[str, Any], data: dict[str, Any]) -> None:
    groups["medications"].append(medication_line(data))


def collect_vaccination(groups: RecordGroups, _: dict[str, Any], data: dict[str, Any]) -> None:
    groups["vaccinations"].append(
        {"vaccine": text(data.get("vaccine")), "next_due": date_text(data.get("nextDueAt"))}
    )


def collect_lab(groups: RecordGroups, _: dict[str, Any], data: dict[str, Any]) -> None:
    groups["labs"].append(
        {
            "test": text(data.get("test")),
            "result": f"{text(data.get('result'))} {text(data.get('unit'))}".strip(),
            "range": text(data.get("referenceRange")),
            "flag": LAB_FLAGS.get(str(data.get("flag")), ""),
        }
    )


def collect_imaging(groups: RecordGroups, _: dict[str, Any], data: dict[str, Any]) -> None:
    title = f"{MODALITY.get(str(data.get('modality')), 'Imaging')}, {text(data.get('region'))}"
    groups["imaging"].append({"title": title, "findings": text(data.get("findings"))})


def collect_procedure(groups: RecordGroups, _: dict[str, Any], data: dict[str, Any]) -> None:
    groups["procedures"].append({"procedure": text(data.get("procedure")), "notes": text(data.get("notes"))})


def collect_weight(groups: RecordGroups, _: dict[str, Any], data: dict[str, Any]) -> None:
    groups["weights"].append(f"{data.get('kg')} kg")


def collect_note(groups: RecordGroups, _: dict[str, Any], data: dict[str, Any]) -> None:
    groups["notes"].append(text(data.get("text")))


def collect_allergy(groups: RecordGroups, _: dict[str, Any], data: dict[str, Any]) -> None:
    reaction = text(data.get("reaction"))
    groups["notes"].append(
        f"Allergic to {text(data.get('substance'))}" + (f": {reaction}" if reaction else "")
    )


COLLECTORS: Final[dict[str, RecordCollector]] = {
    "visit": collect_visit,
    "medication": collect_medication,
    "vaccination": collect_vaccination,
    "lab": collect_lab,
    "imaging": collect_imaging,
    "procedure": collect_procedure,
    "weight": collect_weight,
    "note": collect_note,
    "allergy": collect_allergy,
}


def report_records(records: list[dict[str, Any]]) -> RecordGroups:
    groups: RecordGroups = {key: [] for key in RECORD_GROUPS}
    for record in records:
        collect = COLLECTORS.get(str(record.get("kind")))
        raw = record.get("data")
        if collect is not None:
            collect(groups, record, raw if isinstance(raw, dict) else {})
    return groups


def clinic_zone(name: str) -> ZoneInfo:
    try:
        return ZoneInfo(name or FALLBACK_TIMEZONE)
    except (ZoneInfoNotFoundError, ValueError):
        return ZoneInfo(FALLBACK_TIMEZONE)


async def report_context(data: dict[str, Any], spec: TemplateSpec, today: date) -> dict[str, Any]:
    appointment = data.get("appointment", {})
    clinic = data.get("clinic", {})
    pet = data.get("pet", {})
    owner = data.get("owner", {})
    vet = data.get("vet", {})
    zone = clinic_zone(text(clinic.get("timezone")))
    starts = parse_instant(appointment.get("startsAt"))
    when = starts.astimezone(zone) if starts else None
    species = text(pet.get("species"))
    breed = text(pet.get("breed"))
    context = snippet_context(
        text(pet.get("name")),
        species,
        text(owner.get("displayName")),
        text(vet.get("displayName")),
        text(clinic.get("name")),
        today,
    )
    intro, closing = await snippets(spec, context)
    return {
        "title": f"Visit report, {text(pet.get('name'))}",
        "heading": "Visit report",
        "visit": {
            "when": f"{when:%A} {day_label(when.date())}, {when:%H:%M}" if when else "",
            "reason": text(appointment.get("reason")),
            "triage_note": text(appointment.get("triageNote")),
        },
        "pet": {
            "name": text(pet.get("name")),
            "description": f"{species.capitalize()}, {breed}" if breed else species.capitalize(),
            "microchip": text(pet.get("microchip")),
        },
        "owner": {"name": text(owner.get("displayName"))},
        "vet": {"name": text(vet.get("displayName"))},
        "records": report_records(list(data.get("records") or [])),
        "intro": intro,
        "closing": closing,
        "sections": [section for section in spec.sections if section in SECTIONS["visit_report"]],
    }


def invoice_line(line: dict[str, Any], currency: str) -> dict[str, Any]:
    return {
        "description": text(line.get("description")),
        "quantity": line.get("quantity", 1),
        "unit_price": money(line.get("unitPriceCents"), currency),
        "total": money(line.get("totalCents"), currency),
    }


def payment_context(payment: Any, currency: str) -> dict[str, Any] | None:
    if not isinstance(payment, dict):
        return None
    return {
        "amount": money(payment.get("amountCents"), text(payment.get("currency")) or currency),
        "method": text(payment.get("method")) or DEFAULT_PAYMENT_METHOD,
        "reference": text(payment.get("reference")),
        "paid_at": date_text(payment.get("paidAt")) or "",
    }


async def invoice_context(
    invoice: dict[str, Any], visit: dict[str, Any] | None, spec: TemplateSpec, today: date
) -> dict[str, Any]:
    currency = text(invoice.get("currency")) or DEFAULT_CURRENCY
    owner_name = text((visit or {}).get("owner", {}).get("displayName"))
    vet_name = text((visit or {}).get("vet", {}).get("displayName"))
    clinic_name = text(invoice.get("clinicName")) or text((visit or {}).get("clinic", {}).get("name"))
    pet_name = text(invoice.get("petName"))
    context = snippet_context(
        pet_name, text((visit or {}).get("pet", {}).get("species")), owner_name, vet_name, clinic_name, today
    )
    intro, closing = await snippets(spec, context)
    status = text(invoice.get("status")).replace("_", " ").capitalize()
    return {
        "title": f"Invoice {text(invoice.get('number'))}",
        "invoice": {
            "number": text(invoice.get("number")),
            "status": status,
            "service_date": date_text(invoice.get("serviceDate")) or "",
            "issued_at": date_text(invoice.get("issuedAt")),
            "total": money(invoice.get("totalCents"), currency),
            "lines": [invoice_line(line, currency) for line in invoice.get("lines") or []],
            "payment": payment_context(invoice.get("payment"), currency),
        },
        "owner": {"name": owner_name or "Pet owner"},
        "pet": {"name": pet_name},
        "intro": intro,
        "closing": closing,
        "sections": [section for section in spec.sections if section in SECTIONS["invoice"]],
    }


SAMPLE_REPORT: Final[dict[str, Any]] = {
    "appointment": {
        "startsAt": "2026-11-02T09:30:00Z",
        "reason": "Limping on the front leg since the weekend",
        "triageNote": "No red flags in the description.",
    },
    "clinic": {"name": PLACEHOLDER_CLINIC_NAME, "timezone": FALLBACK_TIMEZONE},
    "pet": {"name": "Max", "species": "dog", "breed": "Labrador Retriever", "microchip": "985112010000001"},
    "owner": {"displayName": "Mia Walker"},
    "vet": {"displayName": "Dr. Ann James"},
    "records": [
        {
            "kind": "visit",
            "data": {
                "diagnosis": "Soft tissue sprain, left carpus",
                "medications": [
                    {"name": "Meloxicam", "dosage": "0.1 mg/kg once daily with food", "durationDays": 5}
                ],
                "followUpAt": "2026-11-12",
            },
            "summary": "Max has a mild sprain. Rest him for a week and give the pain relief with food.",
        },
        {"kind": "imaging", "data": {"modality": "xray", "region": "Front limb", "findings": "No fracture."}},
        {
            "kind": "lab",
            "data": {
                "test": "ALT",
                "result": "142",
                "unit": "U/L",
                "referenceRange": "10-125",
                "flag": "high",
            },
        },
        {"kind": "weight", "data": {"kg": 31.2}},
        {"kind": "note", "data": {"text": "Calm on the table."}},
    ],
}

SAMPLE_INVOICE: Final[dict[str, Any]] = {
    "number": "INV-2026-0001",
    "status": "issued",
    "petName": "Max",
    "clinicName": PLACEHOLDER_CLINIC_NAME,
    "serviceDate": "2026-11-02",
    "issuedAt": "2026-11-02T12:00:00Z",
    "currency": "EUR",
    "totalCents": 10500,
    "lines": [
        {"description": "Consultation", "quantity": 1, "unitPriceCents": 4500, "totalCents": 4500},
        {"description": "Meloxicam", "quantity": 1, "unitPriceCents": 1500, "totalCents": 1500},
        {"description": "Imaging", "quantity": 1, "unitPriceCents": 4500, "totalCents": 4500},
    ],
    "payment": None,
}
