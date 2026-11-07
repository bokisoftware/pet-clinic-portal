import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import date
from typing import Annotated, Any, Final
from uuid import UUID

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncConnection

from documents.api.access import ensure_editor, ensure_reader
from documents.api.dependencies import ConnectionDep, RuntimeDep
from documents.api.responses import PDF_MEDIA_TYPE, binary_content, no_content, pdf_response
from documents.api.schemas import TemplateBody, TemplatePatch, TemplateResponse
from documents.db import repository
from documents.db.repository import (
    DefaultTemplateConflictError,
    clear_default,
    insert_template,
    latest_clinic_name,
    saved_letterhead,
    template_by_id,
    templates_for,
)
from documents.pdf.builders import (
    PLACEHOLDER_CLINIC_NAME,
    SECTIONS,
    TEMPLATE_FILES,
    SnippetPeople,
    TemplateKind,
    TemplateSection,
    TemplateSpec,
    letterhead_with_defaults,
    snippet_context,
    spec_from_row,
)
from documents.pdf.invoice import invoice_context
from documents.pdf.render import Letterhead, render_pdf_async
from documents.pdf.report import report_context
from documents.pdf.samples import SAMPLE_INVOICE, SAMPLE_REPORT
from documents.pdf.snippets import SnippetError, SnippetRenderError, render_snippets, validate_snippet
from petportal_service.auth import Principal, require_roles
from petportal_service.errors import ApiError, bad_request, error_responses, not_found

router = APIRouter(tags=["templates"])
CHECK_PEOPLE: Final = SnippetPeople(pet="Max", species="dog", owner="Owner", vet="Vet", clinic="Clinic")
Staff = Annotated[Principal, Depends(require_roles("vet", "admin"))]
Vet = Annotated[Principal, Depends(require_roles("vet"))]


def to_response(row: dict[str, Any]) -> TemplateResponse:
    return TemplateResponse(
        id=row["id"],
        clinic_id=row["clinic_id"],
        kind=row["kind"],
        name=row["name"],
        is_default=row["is_default"],
        intro=row["intro"],
        closing=row["closing"],
        sections=list(row["sections"]),
    )


DEFAULT_CONFLICT_MESSAGE: Final = (
    "Another template was made the default at the same time; reload the templates and try again"
)


@asynccontextmanager
async def default_conflict_as_409() -> AsyncIterator[None]:
    try:
        yield
    except DefaultTemplateConflictError as error:
        raise ApiError(409, DEFAULT_CONFLICT_MESSAGE) from error


async def check_snippets(intro: str | None, closing: str | None, today: date) -> None:
    for field, value in (("intro", intro), ("closing", closing)):
        if value is None:
            continue
        try:
            validate_snippet(value)
            await render_snippets([value], snippet_context(CHECK_PEOPLE, today))
        except (SnippetError, SnippetRenderError) as error:
            raise bad_request(f"{field}: {error}") from error


def check_sections(kind: TemplateKind, sections: list[TemplateSection] | None) -> None:
    if sections is not None:
        unknown = [section for section in sections if section not in SECTIONS[kind]]
        if unknown:
            raise bad_request(f"sections: {unknown[0]} is not a {kind.replace('_', ' ')} section")
        if len(set(sections)) != len(sections):
            raise bad_request("sections: each section once")


async def editable(connection: AsyncConnection, principal: Principal, template_id: UUID) -> dict[str, Any]:
    row = await template_by_id(connection, template_id)
    if row is None or not principal.can_read_clinic(row["clinic_id"]):
        raise not_found("Template not found")
    return row


@router.get(
    "/clinics/{clinic_id}/templates",
    response_model=list[TemplateResponse],
    summary="The clinic's PDF templates",
    responses=error_responses(400, 401, 403, 503),
)
async def list_templates(
    clinic_id: UUID, principal: Staff, connection: ConnectionDep
) -> list[TemplateResponse]:
    ensure_reader(principal, clinic_id)
    return [to_response(row) for row in await templates_for(connection, clinic_id)]


@router.post(
    "/clinics/{clinic_id}/templates",
    status_code=201,
    response_model=TemplateResponse,
    summary="Add a template; a new default replaces the old one of its kind",
    responses=error_responses(400, 401, 403, 409, 503),
)
async def create_template(
    clinic_id: UUID, body: TemplateBody, principal: Vet, connection: ConnectionDep, runtime: RuntimeDep
) -> TemplateResponse:
    ensure_editor(principal, clinic_id)
    check_sections(body.kind, body.sections)
    await check_snippets(body.intro, body.closing, runtime.clock().date())
    if body.is_default:
        await clear_default(connection, clinic_id, body.kind)
    now = runtime.clock()
    values = {
        "id": uuid.uuid4(),
        "clinic_id": clinic_id,
        "kind": body.kind,
        "name": body.name,
        "is_default": body.is_default,
        "intro": body.intro,
        "closing": body.closing,
        "sections": body.sections,
        "created_at": now,
        "updated_at": now,
    }
    async with default_conflict_as_409():
        await insert_template(connection, values)
    return to_response(values)


@router.patch(
    "/templates/{template_id}",
    response_model=TemplateResponse,
    summary="Change a template",
    responses=error_responses(400, 401, 403, 404, 409, 503),
)
async def update_template(
    template_id: UUID, body: TemplatePatch, principal: Vet, connection: ConnectionDep, runtime: RuntimeDep
) -> TemplateResponse:
    row = await editable(connection, principal, template_id)
    ensure_editor(principal, row["clinic_id"])
    check_sections(row["kind"], body.sections)
    await check_snippets(body.intro, body.closing, runtime.clock().date())
    changes = {key: value for key, value in body.model_dump(exclude_unset=True).items() if value is not None}
    if changes.get("is_default"):
        await clear_default(connection, row["clinic_id"], row["kind"])
    async with default_conflict_as_409():
        await repository.update_template(connection, template_id, {**changes, "updated_at": runtime.clock()})
    updated = await template_by_id(connection, template_id)
    if updated is None:
        raise not_found("Template not found")
    return to_response(updated)


@router.delete(
    "/templates/{template_id}",
    status_code=204,
    response_class=Response,
    summary="Delete a template",
    responses=error_responses(400, 401, 403, 404, 503),
)
async def delete_template(template_id: UUID, principal: Vet, connection: ConnectionDep) -> Response:
    row = await editable(connection, principal, template_id)
    ensure_editor(principal, row["clinic_id"])
    await repository.delete_template(connection, template_id)
    return no_content()


async def sample_context(
    kind: TemplateKind, letterhead: Letterhead, spec: TemplateSpec, today: date
) -> dict[str, Any]:
    if kind == "invoice":
        invoice = SAMPLE_INVOICE.model_copy(update={"clinic_name": letterhead.clinic_name})
        return await invoice_context(invoice, None, spec, today)
    clinic = SAMPLE_REPORT.clinic.model_copy(update={"name": letterhead.clinic_name})
    return await report_context(SAMPLE_REPORT.model_copy(update={"clinic": clinic}), spec, today)


@router.get(
    "/templates/{template_id}/preview.pdf",
    response_class=Response,
    summary="The template rendered with sample data and the clinic's letterhead",
    responses={200: binary_content(PDF_MEDIA_TYPE), **error_responses(400, 401, 403, 404, 422, 503)},
)
async def preview_template_pdf(
    template_id: UUID, principal: Staff, connection: ConnectionDep, runtime: RuntimeDep
) -> Response:
    row = await editable(connection, principal, template_id)
    clinic_name = await latest_clinic_name(connection, row["clinic_id"]) or PLACEHOLDER_CLINIC_NAME
    letterhead = letterhead_with_defaults(
        await saved_letterhead(connection, row["clinic_id"]), clinic_name, ""
    )
    kind: TemplateKind = row["kind"]
    context = await sample_context(kind, letterhead, spec_from_row(row), runtime.clock().date())
    pdf = await render_pdf_async(TEMPLATE_FILES[kind], letterhead, context)
    return pdf_response(pdf, f"{row['name']}.pdf")
