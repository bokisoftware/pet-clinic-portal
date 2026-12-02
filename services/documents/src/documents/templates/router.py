from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Response

from documents.dependencies import ConnectionDep, RuntimeDep
from documents.responses import PDF_MEDIA_TYPE, binary_content, no_content, pdf_response
from documents.templates import service
from documents.templates.schemas import TemplateBody, TemplatePatch, TemplateResponse
from documents.templates.utils import new_template, template_changes, template_response
from petportal_service.auth import Principal, require_roles
from petportal_service.errors import error_responses

router = APIRouter(tags=["templates"])


Staff = Annotated[Principal, Depends(require_roles("vet", "admin"))]


Vet = Annotated[Principal, Depends(require_roles("vet"))]


@router.get(
    "/clinics/{clinic_id}/templates",
    summary="The clinic's PDF templates",
    responses=error_responses(400, 401, 403, 503),
)
async def list_templates(
    clinic_id: UUID, principal: Staff, connection: ConnectionDep
) -> list[TemplateResponse]:
    rows = await service.list_templates(connection, principal, clinic_id)
    return [template_response(row) for row in rows]


@router.post(
    "/clinics/{clinic_id}/templates",
    status_code=201,
    summary="Add a template; a new default replaces the old one of its kind",
    responses=error_responses(400, 401, 403, 409, 503),
)
async def create_template(
    clinic_id: UUID, body: TemplateBody, principal: Vet, connection: ConnectionDep, runtime: RuntimeDep
) -> TemplateResponse:
    return template_response(
        await service.create_template(connection, principal, clinic_id, new_template(body), runtime.clock())
    )


@router.patch(
    "/templates/{template_id}",
    summary="Change a template",
    responses=error_responses(400, 401, 403, 404, 409, 503),
)
async def update_template(
    template_id: UUID, body: TemplatePatch, principal: Vet, connection: ConnectionDep, runtime: RuntimeDep
) -> TemplateResponse:
    return template_response(
        await service.update_template(
            connection, principal, template_id, template_changes(body), runtime.clock()
        )
    )


@router.delete(
    "/templates/{template_id}",
    status_code=204,
    response_class=Response,
    summary="Delete a template",
    responses=error_responses(400, 401, 403, 404, 503),
)
async def delete_template(template_id: UUID, principal: Vet, connection: ConnectionDep) -> Response:
    await service.delete_template(connection, principal, template_id)
    return no_content()


@router.get(
    "/templates/{template_id}/preview.pdf",
    response_class=Response,
    summary="The template rendered with sample data and the clinic's letterhead",
    responses={200: binary_content(PDF_MEDIA_TYPE), **error_responses(400, 401, 403, 404, 422, 503)},
)
async def preview_template_pdf(
    template_id: UUID, principal: Staff, connection: ConnectionDep, runtime: RuntimeDep
) -> Response:
    rendered = await service.preview_template(connection, principal, template_id, runtime.clock().date())
    return pdf_response(rendered.pdf, f"{rendered.name}.pdf")
