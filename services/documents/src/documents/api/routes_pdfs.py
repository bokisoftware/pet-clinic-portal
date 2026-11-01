import asyncio
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response
from fastapi.responses import Response as RawResponse
from sqlalchemy.ext.asyncio import AsyncConnection

from documents.api.auth import Principal, require_roles
from documents.api.dependencies import ConnectionDep, RuntimeDep
from documents.api.errors import ApiError, error_responses, not_found
from documents.api.routes_letterhead import saved_letterhead
from documents.api.routes_templates import pdf_response
from documents.db.repository import default_template, template_by_id
from documents.pdf.builders import (
    BUILT_IN,
    TemplateKind,
    TemplateSpec,
    invoice_context,
    letterhead_with_defaults,
    report_context,
    spec_from_row,
)
from documents.pdf.render import render_pdf

router = APIRouter(tags=["pdfs"])
Reader = Annotated[Principal, Depends(require_roles("owner", "vet", "admin"))]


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


@router.get(
    "/invoices/{invoice_id}.pdf",
    response_class=RawResponse,
    summary="An invoice as PDF (its owner, vets of its clinic)",
    responses={200: {"content": {"application/pdf": {}}}, **error_responses(401, 403, 404, 502)},
)
async def invoice_pdf(
    invoice_id: UUID,
    principal: Reader,
    connection: ConnectionDep,
    runtime: RuntimeDep,
    template_id: Annotated[UUID | None, Query(alias="templateId")] = None,
) -> Response:
    invoice = await runtime.upstream.invoice(invoice_id)
    clinic_id = uuid_of(invoice.get("clinicId"))
    if not principal.can_see(clinic_id, uuid_of(invoice.get("ownerUserId"))):
        raise not_found("Invoice not found")
    visit: dict[str, Any] | None = None
    if invoice.get("appointmentId"):
        try:
            visit = await runtime.upstream.report_data(uuid_of(invoice.get("appointmentId")))
        except ApiError:
            visit = None
    spec = await chosen_spec(connection, clinic_id, "invoice", template_id)
    clinic = (visit or {}).get("clinic", {})
    letterhead = letterhead_with_defaults(
        await saved_letterhead(connection, clinic_id),
        str(invoice.get("clinicName") or clinic.get("name") or ""),
        str(clinic.get("address") or ""),
    )
    context = invoice_context(invoice, visit, spec, runtime.clock().date())
    pdf = await asyncio.to_thread(render_pdf, "invoice.html.j2", letterhead, context)
    return pdf_response(pdf, f"{invoice.get('number') or 'invoice'}.pdf")


@router.get(
    "/appointments/{appointment_id}/report.pdf",
    response_class=RawResponse,
    summary="A visit report as PDF (the pet's owner, vets of the clinic)",
    responses={200: {"content": {"application/pdf": {}}}, **error_responses(401, 403, 404, 502)},
)
async def report_pdf(
    appointment_id: UUID,
    principal: Reader,
    connection: ConnectionDep,
    runtime: RuntimeDep,
    template_id: Annotated[UUID | None, Query(alias="templateId")] = None,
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
    context = report_context(data, spec, runtime.clock().date())
    pdf = await asyncio.to_thread(render_pdf, "report.html.j2", letterhead, context)
    pet = str(data.get("pet", {}).get("name") or "visit")
    starts = str(data.get("appointment", {}).get("startsAt") or "")[:10]
    return pdf_response(pdf, f"Visit report {pet} {starts}.pdf".strip())
