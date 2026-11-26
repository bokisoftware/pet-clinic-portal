from typing import Annotated, Final
from uuid import UUID

from fastapi import APIRouter, Depends, File, Response, UploadFile
from sqlalchemy.ext.asyncio import AsyncConnection

from documents.api.access import ensure_editor, ensure_reader
from documents.api.dependencies import ConnectionDep, RuntimeDep
from documents.api.responses import NO_CACHE, binary_content, no_content
from documents.api.schemas import LetterheadBody, LetterheadResponse
from documents.db import repository
from documents.db.repository import latest_clinic_name, saved_letterhead, set_logo
from documents.files.sniff import sniff_image
from documents.pdf.render import DEFAULT_ACCENT, Letterhead
from petportal_service.auth import Principal, refuse_demo_upload, require_roles
from petportal_service.errors import ApiError, error_responses, not_found
from petportal_service.upload_limit import size_label, too_large_message

MAX_LOGO_BYTES: Final = 2 * 1024 * 1024
LOGO_UPLOAD_PATH: Final = r"/api/documents/clinics/[^/]+/letterhead/logo"

router = APIRouter(tags=["letterhead"])
Staff = Annotated[Principal, Depends(require_roles("vet", "admin"))]
Vet = Annotated[Principal, Depends(require_roles("vet"))]


def to_response(letterhead: Letterhead) -> LetterheadResponse:
    return LetterheadResponse(
        clinic_name=letterhead.clinic_name or "Clinic",
        address_lines=letterhead.address_lines,
        phone=letterhead.phone,
        email=letterhead.email,
        website=letterhead.website,
        accent_color=letterhead.accent_color,
        footer=letterhead.footer,
        has_logo=letterhead.logo is not None,
    )


async def stored_response(connection: AsyncConnection, clinic_id: UUID) -> LetterheadResponse:
    saved = await saved_letterhead(connection, clinic_id)
    if saved is None:
        raise not_found("Letterhead not found")
    return to_response(saved)


@router.get(
    "/clinics/{clinic_id}/letterhead",
    response_model=LetterheadResponse,
    summary="The clinic's letterhead for PDFs; defaults until one is saved",
    responses=error_responses(400, 401, 403, 503),
)
async def get_letterhead(clinic_id: UUID, principal: Staff, connection: ConnectionDep) -> LetterheadResponse:
    ensure_reader(principal, clinic_id)
    saved = await saved_letterhead(connection, clinic_id)
    if saved is not None:
        return to_response(saved)
    return to_response(
        Letterhead(clinic_name=await latest_clinic_name(connection, clinic_id), accent_color=DEFAULT_ACCENT)
    )


@router.put(
    "/clinics/{clinic_id}/letterhead",
    response_model=LetterheadResponse,
    summary="Save the clinic's letterhead (vets of the clinic)",
    responses=error_responses(400, 401, 403, 503),
)
async def save_letterhead(
    clinic_id: UUID, body: LetterheadBody, principal: Vet, connection: ConnectionDep, runtime: RuntimeDep
) -> LetterheadResponse:
    ensure_editor(principal, clinic_id)
    await repository.save_letterhead(
        connection,
        clinic_id,
        {
            "clinic_name": body.clinic_name,
            "address_lines": [line for line in body.address_lines if line],
            "phone": body.phone,
            "email": body.email,
            "website": body.website,
            "accent_color": body.accent_color.lower(),
            "footer": body.footer,
            "updated_at": runtime.clock(),
        },
    )
    return await stored_response(connection, clinic_id)


@router.put(
    "/clinics/{clinic_id}/letterhead/logo",
    response_model=LetterheadResponse,
    summary=f"Replace the logo (PNG or JPEG, up to {size_label(MAX_LOGO_BYTES)}); save the letterhead first",
    responses=error_responses(400, 401, 403, 404, 411, 413, 415, 503),
)
async def replace_letterhead_logo(
    clinic_id: UUID,
    principal: Vet,
    connection: ConnectionDep,
    runtime: RuntimeDep,
    file: Annotated[UploadFile, File()],
) -> LetterheadResponse:
    refuse_demo_upload(principal)
    ensure_editor(principal, clinic_id)
    data = await file.read()
    if len(data) > MAX_LOGO_BYTES:
        raise ApiError(413, too_large_message(MAX_LOGO_BYTES, "logo"))
    content_type = sniff_image(data)
    if content_type is None:
        raise ApiError(415, "Upload the logo as PNG or JPEG")
    await runtime.safety.check(data)
    if not await set_logo(connection, clinic_id, data, content_type, runtime.clock()):
        raise not_found("Save the letterhead before adding a logo")
    return await stored_response(connection, clinic_id)


@router.get(
    "/clinics/{clinic_id}/letterhead/logo",
    response_class=Response,
    summary="The clinic's logo",
    responses={
        200: binary_content("image/png", "image/jpeg"),
        **error_responses(400, 401, 403, 404, 503),
    },
)
async def get_letterhead_logo(clinic_id: UUID, principal: Staff, connection: ConnectionDep) -> Response:
    ensure_reader(principal, clinic_id)
    saved = await saved_letterhead(connection, clinic_id)
    if saved is None or saved.logo is None or saved.logo_content_type is None:
        raise not_found("No logo")
    return Response(
        content=saved.logo, media_type=saved.logo_content_type, headers={"cache-control": NO_CACHE}
    )


@router.delete(
    "/clinics/{clinic_id}/letterhead/logo",
    status_code=204,
    response_class=Response,
    summary="Remove the logo",
    responses=error_responses(400, 401, 403, 404, 503),
)
async def delete_letterhead_logo(
    clinic_id: UUID, principal: Vet, connection: ConnectionDep, runtime: RuntimeDep
) -> Response:
    ensure_editor(principal, clinic_id)
    if not await set_logo(connection, clinic_id, None, None, runtime.clock()):
        raise not_found("No letterhead")
    return no_content()
