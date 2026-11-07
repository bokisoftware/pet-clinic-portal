import logging
from typing import Annotated, Any, Final
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.ext.asyncio import AsyncConnection

from documents.api.dependencies import ConnectionDep, RuntimeDep
from documents.api.responses import PDF_MEDIA_TYPE, binary_content, pdf_response
from documents.clients.models import Invoice, ReportData
from documents.clients.upstream import Upstream
from documents.db.repository import default_template, saved_letterhead, template_by_id
from documents.pdf.builders import (
    BUILT_IN,
    TEMPLATE_FILES,
    TemplateKind,
    TemplateSpec,
    letterhead_with_defaults,
    spec_from_row,
)
from documents.pdf.invoice import invoice_context
from documents.pdf.render import render_pdf_async
from documents.pdf.report import report_context
from petportal_service.auth import Principal, require_roles
from petportal_service.errors import ApiError, error_responses, not_found

logger = logging.getLogger(__name__)

router = APIRouter(tags=["pdfs"])
Reader = Annotated[Principal, Depends(require_roles("owner", "vet", "admin"))]
TemplateChoice = Annotated[UUID | None, Query(alias="templateId")]
PDF_ERRORS: Final[dict[int | str, dict[str, Any]]] = {
    200: binary_content(PDF_MEDIA_TYPE),
    **error_responses(400, 401, 403, 404, 422, 502, 503),
}


async def chosen_spec(
    connection: AsyncConnection, clinic_id: UUID, kind: TemplateKind, template_id: UUID | None
) -> TemplateSpec:
    if template_id is not None:
        row = await template_by_id(connection, template_id)
        if row is None or row["clinic_id"] != clinic_id or row["kind"] != kind:
            raise not_found("Template not found")
        return spec_from_row(row)
    row = await default_template(connection, clinic_id, kind)
    return spec_from_row(row) if row is not None else BUILT_IN[kind]


async def visit_of_invoice(upstream: Upstream, invoice: Invoice) -> ReportData | None:
    try:
        return await upstream.report_data(invoice.appointment_id)
    except ApiError as error:
        logger.warning(
            "invoice visit unavailable, rendering without it",
            extra={"invoiceId": str(invoice.id), "status": error.status, "error": error.message},
        )
        return None


@router.get(
    "/invoices/{invoice_id}.pdf",
    response_class=Response,
    summary="An invoice as PDF (its owner, vets of its clinic)",
    responses=PDF_ERRORS,
)
async def get_invoice_pdf(
    invoice_id: UUID,
    principal: Reader,
    connection: ConnectionDep,
    runtime: RuntimeDep,
    template_id: TemplateChoice = None,
) -> Response:
    invoice = await runtime.upstream.invoice(invoice_id)
    clinic_id = invoice.clinic_id
    if not principal.can_see(clinic_id, invoice.owner_user_id):
        raise not_found("Invoice not found")
    visit = await visit_of_invoice(runtime.upstream, invoice)
    spec = await chosen_spec(connection, clinic_id, "invoice", template_id)
    letterhead = letterhead_with_defaults(
        await saved_letterhead(connection, clinic_id),
        invoice.clinic_name or (visit.clinic.name if visit else ""),
        visit.clinic.address if visit else "",
    )
    context = await invoice_context(invoice, visit, spec, runtime.clock().date())
    pdf = await render_pdf_async(TEMPLATE_FILES["invoice"], letterhead, context)
    return pdf_response(pdf, f"{invoice.number}.pdf")


@router.get(
    "/appointments/{appointment_id}/report.pdf",
    response_class=Response,
    summary="A visit report as PDF (the pet's owner, vets of the clinic)",
    responses=PDF_ERRORS,
)
async def get_visit_report_pdf(
    appointment_id: UUID,
    principal: Reader,
    connection: ConnectionDep,
    runtime: RuntimeDep,
    template_id: TemplateChoice = None,
) -> Response:
    data = await runtime.upstream.report_data(appointment_id)
    clinic = data.clinic
    if not principal.can_see(clinic.id, data.owner.user_id):
        raise not_found("Appointment not found")
    spec = await chosen_spec(connection, clinic.id, "visit_report", template_id)
    letterhead = letterhead_with_defaults(
        await saved_letterhead(connection, clinic.id), clinic.name, clinic.address
    )
    context = await report_context(data, spec, runtime.clock().date())
    pdf = await render_pdf_async(TEMPLATE_FILES["visit_report"], letterhead, context)
    starts = data.appointment.starts_at.date().isoformat()
    return pdf_response(pdf, f"Visit report {data.pet.name} {starts}.pdf")
