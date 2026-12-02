import uuid
from collections.abc import AsyncIterator, Sequence
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import date, datetime
from typing import Any, Final
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncConnection

from documents import repository
from documents.dependencies import ensure_editor, ensure_reader
from documents.pdfs.builders import (
    PLACEHOLDER_CLINIC_NAME,
    SECTIONS,
    TEMPLATE_FILES,
    SnippetPeople,
    TemplateSpec,
    letterhead_with_defaults,
    snippet_context,
    spec_of,
)
from documents.pdfs.invoice import invoice_context
from documents.pdfs.kinds import TemplateKind
from documents.pdfs.render import Letterhead, render_pdf_async
from documents.pdfs.report import report_context
from documents.pdfs.samples import SAMPLE_INVOICE, SAMPLE_REPORT
from documents.pdfs.snippets import SnippetError, SnippetRenderError, render_snippets, validate_snippet
from documents.repository import DefaultTemplateConflictError, TemplateChanges, TemplateRow
from petportal_service.auth import Principal
from petportal_service.errors import ApiError, bad_request, not_found

CHECK_PEOPLE: Final = SnippetPeople(pet="Max", species="dog", owner="Owner", vet="Vet", clinic="Clinic")


DEFAULT_CONFLICT_MESSAGE: Final = (
    "Another template was made the default at the same time; reload the templates and try again"
)


@dataclass(frozen=True, slots=True)
class NewTemplate:
    kind: TemplateKind
    name: str
    is_default: bool
    intro: str
    closing: str
    sections: Sequence[str]


@dataclass(frozen=True, slots=True)
class RenderedTemplate:
    name: str
    pdf: bytes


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


def check_sections(kind: TemplateKind, sections: Sequence[str] | None) -> None:
    if sections is None:
        return
    unknown = [section for section in sections if section not in SECTIONS[kind]]
    if unknown:
        raise bad_request(f"sections: {unknown[0]} is not a {kind.replace('_', ' ')} section")
    if len(set(sections)) != len(sections):
        raise bad_request("sections: each section once")


async def readable(connection: AsyncConnection, principal: Principal, template_id: UUID) -> TemplateRow:
    row = await repository.template_by_id(connection, template_id)
    if row is None or not principal.can_read_clinic(row.clinic_id):
        raise not_found("Template not found")
    return row


async def editable(connection: AsyncConnection, principal: Principal, template_id: UUID) -> TemplateRow:
    row = await readable(connection, principal, template_id)
    ensure_editor(principal, row.clinic_id)
    return row


async def list_templates(
    connection: AsyncConnection, principal: Principal, clinic_id: UUID
) -> list[TemplateRow]:
    ensure_reader(principal, clinic_id)
    return await repository.templates_for(connection, clinic_id)


async def create_template(
    connection: AsyncConnection, principal: Principal, clinic_id: UUID, new: NewTemplate, now: datetime
) -> TemplateRow:
    ensure_editor(principal, clinic_id)
    check_sections(new.kind, new.sections)
    await check_snippets(new.intro, new.closing, now.date())
    if new.is_default:
        await repository.clear_default(connection, clinic_id, new.kind)
    row = TemplateRow(
        id=uuid.uuid4(),
        clinic_id=clinic_id,
        kind=new.kind,
        name=new.name,
        is_default=new.is_default,
        intro=new.intro,
        closing=new.closing,
        sections=tuple(new.sections),
        created_at=now,
        updated_at=now,
    )
    async with default_conflict_as_409():
        await repository.insert_template(connection, row)
    return row


async def update_template(
    connection: AsyncConnection,
    principal: Principal,
    template_id: UUID,
    changes: TemplateChanges,
    now: datetime,
) -> TemplateRow:
    row = await editable(connection, principal, template_id)
    check_sections(row.kind, changes.get("sections"))
    await check_snippets(changes.get("intro"), changes.get("closing"), now.date())
    if changes.get("is_default"):
        await repository.clear_default(connection, row.clinic_id, row.kind)
    async with default_conflict_as_409():
        await repository.update_template(connection, template_id, changes, now)
    updated = await repository.template_by_id(connection, template_id)
    if updated is None:
        raise not_found("Template not found")
    return updated


async def delete_template(connection: AsyncConnection, principal: Principal, template_id: UUID) -> None:
    await editable(connection, principal, template_id)
    await repository.delete_template(connection, template_id)


async def sample_context(
    kind: TemplateKind, letterhead: Letterhead, spec: TemplateSpec, today: date
) -> dict[str, Any]:
    if kind == "invoice":
        invoice = SAMPLE_INVOICE.model_copy(update={"clinic_name": letterhead.clinic_name})
        return await invoice_context(invoice, None, spec, today)
    clinic = SAMPLE_REPORT.clinic.model_copy(update={"name": letterhead.clinic_name})
    return await report_context(SAMPLE_REPORT.model_copy(update={"clinic": clinic}), spec, today)


async def preview_template(
    connection: AsyncConnection, principal: Principal, template_id: UUID, today: date
) -> RenderedTemplate:
    row = await readable(connection, principal, template_id)
    clinic_name = await repository.latest_clinic_name(connection, row.clinic_id) or PLACEHOLDER_CLINIC_NAME
    letterhead = letterhead_with_defaults(
        await repository.saved_letterhead(connection, row.clinic_id), clinic_name, ""
    )
    context = await sample_context(row.kind, letterhead, spec_of(row), today)
    return RenderedTemplate(
        name=row.name, pdf=await render_pdf_async(TEMPLATE_FILES[row.kind], letterhead, context)
    )
