import base64
from dataclasses import dataclass, field
from typing import Any, Final

from jinja2 import Environment, PackageLoader, StrictUndefined, select_autoescape
from weasyprint import HTML

DEFAULT_ACCENT: Final = "#1f6b62"

environment = Environment(
    loader=PackageLoader("documents", "pdf/templates"),
    autoescape=select_autoescape(["j2", "html"]),
    undefined=StrictUndefined,
)


@dataclass(frozen=True, slots=True)
class Letterhead:
    clinic_name: str = ""
    address_lines: list[str] = field(default_factory=list)
    phone: str = ""
    email: str = ""
    website: str = ""
    accent_color: str = DEFAULT_ACCENT
    footer: str = ""
    logo: bytes | None = None
    logo_content_type: str | None = None


def logo_uri(letterhead: Letterhead) -> str | None:
    if letterhead.logo is None or letterhead.logo_content_type is None:
        return None
    encoded = base64.b64encode(letterhead.logo).decode("ascii")
    return f"data:{letterhead.logo_content_type};base64,{encoded}"


def render_html(template: str, letterhead: Letterhead, context: dict[str, Any]) -> str:
    return environment.get_template(template).render(
        letterhead=letterhead, logo_uri=logo_uri(letterhead), **context
    )


def render_pdf(template: str, letterhead: Letterhead, context: dict[str, Any]) -> bytes:
    pdf: bytes = HTML(string=render_html(template, letterhead, context)).write_pdf()
    return pdf
