import asyncio
import base64
from dataclasses import dataclass, field
from typing import Any, Final

from jinja2 import Environment, PackageLoader, StrictUndefined, select_autoescape
from weasyprint import HTML, default_url_fetcher

DEFAULT_ACCENT: Final = "#3f4fa8"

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


class BlockedResourceError(ValueError):
    pass


def inline_only_fetcher(url: str) -> dict[str, Any]:
    if not url.startswith("data:"):
        raise BlockedResourceError(f"PDFs load no external resources: {url[:80]}")
    fetched: dict[str, Any] = default_url_fetcher(url)
    return fetched


def render_pdf(template: str, letterhead: Letterhead, context: dict[str, Any]) -> bytes:
    html = HTML(string=render_html(template, letterhead, context), url_fetcher=inline_only_fetcher)
    pdf: bytes = html.write_pdf()
    return pdf


async def render_pdf_async(template: str, letterhead: Letterhead, context: dict[str, Any]) -> bytes:
    return await asyncio.to_thread(render_pdf, template, letterhead, context)
