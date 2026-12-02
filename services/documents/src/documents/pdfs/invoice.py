from datetime import date
from typing import Any

from documents.pdfs.builders import (
    DEFAULT_PAYMENT_METHOD,
    SECTIONS,
    SnippetPeople,
    TemplateSpec,
    date_text,
    money,
    snippet_context,
    snippets,
    text,
)
from documents.upstream.schemas import Invoice, ReportData
from petportal_service.contracts.billing import InvoiceLineResponse, PaymentResponse


def invoice_line(line: InvoiceLineResponse, currency: str) -> dict[str, Any]:
    return {
        "description": line.description,
        "quantity": line.quantity,
        "unit_price": money(line.unit_price_cents, currency),
        "total": money(line.total_cents, currency),
    }


def payment_context(payment: PaymentResponse | None, currency: str) -> dict[str, Any] | None:
    if payment is None:
        return None
    return {
        "amount": money(payment.amount_cents, payment.currency or currency),
        "method": payment.method or DEFAULT_PAYMENT_METHOD,
        "reference": payment.reference,
        "paid_at": date_text(payment.paid_at) or "",
    }


def invoice_people(invoice: Invoice, visit: ReportData | None) -> SnippetPeople:
    return SnippetPeople(
        pet=invoice.pet_name,
        species=visit.pet.species if visit else "",
        owner=visit.owner.display_name if visit else "",
        vet=visit.vet.display_name if visit else "",
        clinic=text(invoice.clinic_name) or (visit.clinic.name if visit else ""),
    )


async def invoice_context(
    invoice: Invoice, visit: ReportData | None, spec: TemplateSpec, today: date
) -> dict[str, Any]:
    people = invoice_people(invoice, visit)
    intro, closing = await snippets(spec, snippet_context(people, today))
    currency = invoice.currency
    return {
        "title": f"Invoice {invoice.number}",
        "invoice": {
            "number": invoice.number,
            "status": invoice.status.replace("_", " ").capitalize(),
            "service_date": date_text(invoice.service_date) or "",
            "issued_at": date_text(invoice.issued_at),
            "total": money(invoice.total_cents, currency),
            "lines": [invoice_line(line, currency) for line in invoice.lines],
            "payment": payment_context(invoice.payment, currency),
        },
        "owner": {"name": people.owner or "Pet owner"},
        "pet": {"name": invoice.pet_name},
        "intro": intro,
        "closing": closing,
        "sections": [section for section in spec.sections if section in SECTIONS["invoice"]],
    }
