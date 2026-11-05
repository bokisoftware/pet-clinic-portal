import logging
from typing import Annotated, Any, Final
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.ext.asyncio import AsyncConnection

from documents.api.dependencies import ConnectionDep, RuntimeDep
from documents.api.responses import PDF_MEDIA_TYPE, binary_content, pdf_response
from documents.clients.upstream import Upstream
from documents.db.repository import default_template, saved_letterhead, template_by_id
from documents.pdf.builders import (
    BUILT_IN,
    TEMPLATE_FILES,
    TemplateKind,
    TemplateSpec,
    invoice_context,
    letterhead_with_defaults,
    report_context,
    spec_from_row,
)
from documents.pdf.render import render_pdf_async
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


def uuid_of(value: Any) -> UUID:
    try:
        return UUID(str(value))
    except ValueError as error:
        raise ApiError(502, "The upstream answer had no valid id") from error


async def visit_of_invoice(upstream: Upstream, invoice: dict[str, Any]) -> dict[str, Any] | None:
    if not invoice.get("appointmentId"):
        return None
    try:
        return await upstream.report_data(uuid_of(invoice.get("appointmentId")))
    except ApiError as error:
        logger.warning(
            "invoice visit unavailable, rendering without it",
            extra={"invoiceId": str(invoice.get("id")), "status": error.status, "error": error.message},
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
    clinic_id = uuid_of(invoice.get("clinicId"))
    if not principal.can_see(clinic_id, uuid_of(invoice.get("ownerUserId"))):
        raise not_found("Invoice not found")
    visit = await visit_of_invoice(runtime.upstream, invoice)
    spec = await chosen_spec(connection, clinic_id, "invoice", template_id)
    clinic = (visit or {}).get("clinic", {})
    letterhead = letterhead_with_defaults(
        await saved_letterhead(connection, clinic_id),
        str(invoice.get("clinicName") or clinic.get("name") or ""),
        str(clinic.get("address") or ""),
    )
    context = await invoice_context(invoice, visit, spec, runtime.clock().date())
    pdf = await render_pdf_async(TEMPLATE_FILES["invoice"], letterhead, context)
    return pdf_response(pdf, f"{invoice.get('number') or 'invoice'}.pdf")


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
    clinic = data.get("clinic", {})
    clinic_id = uuid_of(clinic.get("id"))
    if not principal.can_see(clinic_id, uuid_of(data.get("owner", {}).get("userId"))):
        raise not_found("Appointment not found")
    spec = await chosen_spec(connection, clinic_id, "visit_report", template_id)
    letterhead = letterhead_with_defaults(
        await saved_letterhead(connection, clinic_id),
        str(clinic.get("name") or ""),
        str(clinic.get("address") or ""),
    )
    context = await report_context(data, spec, runtime.clock().date())
    pdf = await render_pdf_async(TEMPLATE_FILES["visit_report"], letterhead, context)
    pet = str(data.get("pet", {}).get("name") or "visit")
    starts = str(data.get("appointment", {}).get("startsAt") or "")[:10]
    return pdf_response(pdf, f"Visit report {pet} {starts}.pdf".strip())
