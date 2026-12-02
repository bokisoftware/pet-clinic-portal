import io
from datetime import date

import pytest
from pypdf import PdfReader

from documents.pdfs.builders import BUILT_IN
from documents.pdfs.invoice import invoice_context
from documents.pdfs.render import (
    BlockedResourceError,
    Letterhead,
    inline_only_fetcher,
    logo_uri,
    render_html,
    render_pdf,
)
from documents.pdfs.report import report_context
from documents.pdfs.samples import SAMPLE_INVOICE, SAMPLE_REPORT
from tests.factories import image_bytes

TODAY = date(2026, 11, 2)


def pdf_text(pdf: bytes) -> str:
    return "\n".join(page.extract_text() for page in PdfReader(io.BytesIO(pdf)).pages)


async def test_visit_report_pdf_has_the_letterhead_sections_and_page_numbers() -> None:
    letterhead = Letterhead(
        clinic_name="North Paws",
        address_lines=["12 Birch Street"],
        phone="+49 30 1",
        footer="Open 9-17",
        accent_color="#aa3355",
    )
    pdf = render_pdf(
        "report.html.j2", letterhead, await report_context(SAMPLE_REPORT, BUILT_IN["visit_report"], TODAY)
    )
    assert pdf.startswith(b"%PDF-")
    text = pdf_text(pdf).lower()
    for expected in (
        "North Paws",
        "Visit report",
        "Max",
        "Medications",
        "Meloxicam",
        "Lab results",
        "Page 1 of",
        "Open 9-17",
    ):
        assert expected.lower() in text


async def test_invoice_pdf_lists_the_lines_and_the_total() -> None:
    context = await invoice_context(SAMPLE_INVOICE, None, BUILT_IN["invoice"], TODAY)
    text = pdf_text(render_pdf("invoice.html.j2", Letterhead(clinic_name="North Paws"), context)).lower()
    for expected in ("Invoice INV-2026-0001", "Consultation", "EUR 105.00", "Please pay"):
        assert expected.lower() in text


async def test_logo_is_embedded_as_a_data_uri() -> None:
    logo = image_bytes("PNG", (40, 20))
    letterhead = Letterhead(clinic_name="X", logo=logo, logo_content_type="image/png")
    assert (logo_uri(letterhead) or "").startswith("data:image/png;base64,")
    assert logo_uri(Letterhead()) is None
    html = render_html(
        "invoice.html.j2", letterhead, await invoice_context(SAMPLE_INVOICE, None, BUILT_IN["invoice"], TODAY)
    )
    assert '<img class="logo" src="data:image/png;base64,' in html


def test_pdfs_load_inline_data_but_never_fetch_from_the_network() -> None:
    fetched = inline_only_fetcher("data:text/plain;base64,aGk=")
    assert fetched.get("string") == b"hi" or fetched.get("file_obj") is not None
    for url in ("http://169.254.169.254/latest/meta-data", "file:///etc/passwd"):
        with pytest.raises(BlockedResourceError):
            inline_only_fetcher(url)
