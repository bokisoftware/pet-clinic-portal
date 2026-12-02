from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime
from typing import Any, Final, Protocol
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from markupsafe import Markup

from documents.pdfs.kinds import TemplateKind, TemplateSection
from documents.pdfs.render import Letterhead
from documents.pdfs.snippets import render_snippets


class SavedTemplate(Protocol):
    @property
    def name(self) -> str: ...
    @property
    def intro(self) -> str: ...
    @property
    def closing(self) -> str: ...
    @property
    def sections(self) -> Sequence[str]: ...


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
        intro="Thank you for bringing {{ pet.name }} in today.",
        closing="If anything changes or you have questions, message us in Pet Portal.\n\n{{ vet.name }}",
        sections=SECTIONS["visit_report"],
    ),
    "invoice": TemplateSpec(
        name="Standard invoice",
        intro="",
        closing="Questions about this invoice? Message us in Pet Portal.",
        sections=SECTIONS["invoice"],
    ),
}


def spec_of(template: SavedTemplate) -> TemplateSpec:
    return TemplateSpec(
        name=template.name, intro=template.intro, closing=template.closing, sections=tuple(template.sections)
    )


def day_label(value: date) -> str:
    return f"{value.day} {value:%b %Y}"


def date_text(value: date | datetime | None) -> str | None:
    if value is None:
        return None
    return day_label(value.date() if isinstance(value, datetime) else value)


def money(cents: int, currency: str) -> str:
    return f"{currency} {cents / 100:,.2f}"


def text(value: str | None) -> str:
    return (value or "").strip()


def letterhead_with_defaults(saved: Letterhead | None, clinic_name: str, address: str) -> Letterhead:
    if saved is not None:
        return saved
    lines = [line.strip() for line in address.split(",") if line.strip()][:MAX_ADDRESS_LINES]
    return Letterhead(clinic_name=clinic_name, address_lines=lines)


@dataclass(frozen=True, slots=True)
class SnippetPeople:
    pet: str
    species: str
    owner: str
    vet: str
    clinic: str


def snippet_context(people: SnippetPeople, today: date) -> dict[str, Any]:
    return {
        "pet": {"name": people.pet, "species": people.species},
        "owner": {"name": people.owner},
        "vet": {"name": people.vet},
        "clinic": {"name": people.clinic},
        "date": day_label(today),
    }


async def snippets(spec: TemplateSpec, context: dict[str, Any]) -> tuple[Markup, Markup]:
    intro, closing = await render_snippets([spec.intro, spec.closing], context)
    return intro, closing


def clinic_zone(name: str) -> ZoneInfo:
    try:
        return ZoneInfo(name or FALLBACK_TIMEZONE)
    except (ZoneInfoNotFoundError, ValueError):
        return ZoneInfo(FALLBACK_TIMEZONE)
