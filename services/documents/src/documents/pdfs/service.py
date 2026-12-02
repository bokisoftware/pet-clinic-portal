import logging
from dataclasses import dataclass
from datetime import date
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncConnection

from documents.pdfs.builders import BUILT_IN, TEMPLATE_FILES, TemplateSpec, letterhead_with_defaults, spec_of
from documents.pdfs.invoice import invoice_context
from documents.pdfs.kinds import TemplateKind
from documents.pdfs.render import render_pdf_async
from documents.pdfs.report import report_context
from documents.repository import default_template, saved_letterhead, template_by_id
from documents.upstream.client import Upstream
from documents.upstream.schemas import Invoice, ReportData
from petportal_service.auth import Principal
from petportal_service.errors import ApiError, not_found

logger = logging.getLogger(__name__)


@dataclass(frozen=True, slots=True)
class PdfRequest:
    connection: AsyncConnection
    upstream: Upstream
    principal: Principal
    template_id: UUID | None
    today: date


@dataclass(frozen=True, slots=True)
class NamedPdf:
    filename: str
    content: bytes


async def chosen_spec(
    connection: AsyncConnection, clinic_id: UUID, kind: TemplateKind, template_id: UUID | None
) -> TemplateSpec:
    if template_id is not None:
        row = await template_by_id(connection, template_id)
        if row is None or row.clinic_id != clinic_id or row.kind != kind:
            raise not_found("Template not found")
        return spec_of(row)
    row = await default_template(connection, clinic_id, kind)
    return spec_of(row) if row is not None else BUILT_IN[kind]


async def visit_of_invoice(upstream: Upstream, invoice: Invoice) -> ReportData | None:
    try:
        return await upstream.report_data(invoice.appointment_id)
    except ApiError as error:
        logger.warning(
            "invoice visit unavailable, rendering without it",
            extra={"invoiceId": str(invoice.id), "status": error.status, "error": error.message},
        )
        return None


async def invoice_pdf(request: PdfRequest, invoice_id: UUID) -> NamedPdf:
    invoice = await request.upstream.invoice(invoice_id)
    clinic_id = invoice.clinic_id
    if not request.principal.can_see(clinic_id, invoice.owner_user_id):
        raise not_found("Invoice not found")
    visit = await visit_of_invoice(request.upstream, invoice)
    spec = await chosen_spec(request.connection, clinic_id, "invoice", request.template_id)
    letterhead = letterhead_with_defaults(
        await saved_letterhead(request.connection, clinic_id),
        invoice.clinic_name or (visit.clinic.name if visit else ""),
        visit.clinic.address if visit else "",
    )
    context = await invoice_context(invoice, visit, spec, request.today)
    pdf = await render_pdf_async(TEMPLATE_FILES["invoice"], letterhead, context)
    return NamedPdf(filename=f"{invoice.number}.pdf", content=pdf)


async def visit_report_pdf(request: PdfRequest, appointment_id: UUID) -> NamedPdf:
    data = await request.upstream.report_data(appointment_id)
    clinic = data.clinic
    if not request.principal.can_see(clinic.id, data.owner.user_id):
        raise not_found("Appointment not found")
    spec = await chosen_spec(request.connection, clinic.id, "visit_report", request.template_id)
    letterhead = letterhead_with_defaults(
        await saved_letterhead(request.connection, clinic.id), clinic.name, clinic.address
    )
    context = await report_context(data, spec, request.today)
    pdf = await render_pdf_async(TEMPLATE_FILES["visit_report"], letterhead, context)
    starts = data.appointment.starts_at.date().isoformat()
    return NamedPdf(filename=f"Visit report {data.pet.name} {starts}.pdf", content=pdf)
