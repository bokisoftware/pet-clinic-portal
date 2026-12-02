from typing import Annotated, Any, Final
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response

from documents.dependencies import ConnectionDep, RuntimeDep
from documents.pdfs.service import PdfRequest, invoice_pdf, visit_report_pdf
from documents.responses import PDF_MEDIA_TYPE, binary_content, pdf_response
from petportal_service.auth import Principal, require_roles
from petportal_service.errors import error_responses

router = APIRouter(tags=["pdfs"])


Reader = Annotated[Principal, Depends(require_roles("owner", "vet", "admin"))]


TemplateChoice = Annotated[UUID | None, Query(alias="templateId")]


PDF_ERRORS: Final[dict[int | str, dict[str, Any]]] = {
    200: binary_content(PDF_MEDIA_TYPE),
    **error_responses(400, 401, 403, 404, 422, 502, 503),
}


def pdf_request(
    principal: Reader, connection: ConnectionDep, runtime: RuntimeDep, template_id: TemplateChoice = None
) -> PdfRequest:
    return PdfRequest(
        connection=connection,
        upstream=runtime.upstream,
        principal=principal,
        template_id=template_id,
        today=runtime.clock().date(),
    )


PdfRequestDep = Annotated[PdfRequest, Depends(pdf_request)]


@router.get(
    "/invoices/{invoice_id}.pdf",
    response_class=Response,
    summary="An invoice as PDF (its owner, vets of its clinic)",
    responses=PDF_ERRORS,
)
async def get_invoice_pdf(invoice_id: UUID, request: PdfRequestDep) -> Response:
    pdf = await invoice_pdf(request, invoice_id)
    return pdf_response(pdf.content, pdf.filename)


@router.get(
    "/appointments/{appointment_id}/report.pdf",
    response_class=Response,
    summary="A visit report as PDF (the pet's owner, vets of the clinic)",
    responses=PDF_ERRORS,
)
async def get_visit_report_pdf(appointment_id: UUID, request: PdfRequestDep) -> Response:
    pdf = await visit_report_pdf(request, appointment_id)
    return pdf_response(pdf.content, pdf.filename)
