from dataclasses import dataclass
from datetime import UTC, date, datetime
from typing import Any, Final, Literal
from zoneinfo import ZoneInfo

from markupsafe import Markup

from documents.pdf.render import Letterhead
from documents.pdf.snippets import render_snippet

type TemplateKind = Literal["visit_report", "invoice"]

SECTIONS: Final[dict[TemplateKind, tuple[str, ...]]] = {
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
    lines = [line.strip() for line in address.split(",") if line.strip()][:4]
    return Letterhead(clinic_name=clinic_name, address_lines=lines)


def snippet_context(pet: str, species: str, owner: str, vet: str, clinic: str, today: date) -> dict[str, Any]:
    return {
        "pet": {"name": pet, "species": species},
        "owner": {"name": owner},
        "vet": {"name": vet},
        "clinic": {"name": clinic},
        "date": day_label(today),
    }


def snippets(spec: TemplateSpec, context: dict[str, Any]) -> tuple[Markup, Markup]:
    return render_snippet(spec.intro, context), render_snippet(spec.closing, context)


def report_records(records: list[dict[str, Any]]) -> dict[str, list[Any]]:
    grouped: dict[str, list[Any]] = {
        key: []
        for key in (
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
    }
    for record in records:
        kind = record.get("kind")
        raw = record.get("data")
        data: dict[str, Any] = raw if isinstance(raw, dict) else {}
        if kind == "visit":
            grouped["visits"].append(
                {"diagnosis": text(data.get("diagnosis")), "follow_up": date_text(data.get("followUpAt"))}
            )
            for medication in data.get("medications") or []:
                grouped["medications"].append(
                    {
                        "name": text(medication.get("name")),
                        "dosage": text(medication.get("dosage")),
                        "days": medication.get("durationDays"),
                    }
                )
            if text(record.get("summary")):
                grouped["summaries"].append(text(record.get("summary")))
        elif kind == "medication":
            grouped["medications"].append(
                {
                    "name": text(data.get("name")),
                    "dosage": text(data.get("dosage")),
                    "days": data.get("durationDays"),
                }
            )
        elif kind == "vaccination":
            grouped["vaccinations"].append(
                {"vaccine": text(data.get("vaccine")), "next_due": date_text(data.get("nextDueAt"))}
            )
        elif kind == "lab":
            unit = text(data.get("unit"))
            flag = data.get("flag")
            grouped["labs"].append(
                {
                    "test": text(data.get("test")),
                    "result": f"{text(data.get('result'))} {unit}".strip(),
                    "range": text(data.get("referenceRange")),
                    "flag": {"high": "High", "low": "Low"}.get(str(flag), ""),
                }
            )
        elif kind == "imaging":
            title = f"{MODALITY.get(str(data.get('modality')), 'Imaging')}, {text(data.get('region'))}"
            grouped["imaging"].append({"title": title, "findings": text(data.get("findings"))})
        elif kind == "procedure":
            grouped["procedures"].append(
                {"procedure": text(data.get("procedure")), "notes": text(data.get("notes"))}
            )
        elif kind == "weight":
            grouped["weights"].append(f"{data.get('kg')} kg")
        elif kind == "note":
            grouped["notes"].append(text(data.get("text")))
        elif kind == "allergy":
            reaction = text(data.get("reaction"))
            grouped["notes"].append(
                f"Allergic to {text(data.get('substance'))}" + (f": {reaction}" if reaction else "")
            )
    return grouped


def report_context(data: dict[str, Any], spec: TemplateSpec, today: date) -> dict[str, Any]:
    appointment = data.get("appointment", {})
    clinic = data.get("clinic", {})
    pet = data.get("pet", {})
    owner = data.get("owner", {})
    vet = data.get("vet", {})
    zone = ZoneInfo(text(clinic.get("timezone")) or "UTC")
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
    intro, closing = snippets(spec, context)
    return {
        "title": f"Visit report, {text(pet.get('name'))}",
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


def invoice_context(
    invoice: dict[str, Any], visit: dict[str, Any] | None, spec: TemplateSpec, today: date
) -> dict[str, Any]:
    currency = text(invoice.get("currency")) or "EUR"
    owner_name = text((visit or {}).get("owner", {}).get("displayName"))
    vet_name = text((visit or {}).get("vet", {}).get("displayName"))
    clinic_name = text(invoice.get("clinicName")) or text((visit or {}).get("clinic", {}).get("name"))
    pet_name = text(invoice.get("petName"))
    context = snippet_context(
        pet_name, text((visit or {}).get("pet", {}).get("species")), owner_name, vet_name, clinic_name, today
    )
    intro, closing = snippets(spec, context)
    payment = invoice.get("payment")
    status = text(invoice.get("status")).replace("_", " ").capitalize()
    return {
        "title": f"Invoice {text(invoice.get('number'))}",
        "invoice": {
            "number": text(invoice.get("number")),
            "status": status,
            "service_date": date_text(invoice.get("serviceDate")) or "",
            "issued_at": date_text(invoice.get("issuedAt")),
            "total": money(invoice.get("totalCents"), currency),
            "lines": [
                {
                    "description": text(line.get("description")),
                    "quantity": line.get("quantity", 1),
                    "unit_price": money(line.get("unitPriceCents"), currency),
                    "total": money(line.get("totalCents"), currency),
                }
                for line in invoice.get("lines") or []
            ],
            "payment": {
                "amount": money(payment.get("amountCents"), text(payment.get("currency")) or currency),
                "method": text(payment.get("method")) or "card",
                "reference": text(payment.get("reference")),
                "paid_at": date_text(payment.get("paidAt")) or "",
            }
            if isinstance(payment, dict)
            else None,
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
    "clinic": {"name": "Your clinic", "timezone": "UTC"},
    "pet": {"name": "Max", "species": "dog", "breed": "Labrador Retriever", "microchip": "985112010000001"},
    "owner": {"displayName": "Mia Walker"},
    "vet": {"displayName": "Dr. Ana Novak"},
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
    "clinicName": "Your clinic",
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
