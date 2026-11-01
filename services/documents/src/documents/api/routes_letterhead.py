from typing import Annotated, Any, Final
from uuid import UUID

from fastapi import APIRouter, Depends, File, Response, UploadFile
from fastapi.responses import Response as RawResponse
from sqlalchemy.ext.asyncio import AsyncConnection

from documents.api.auth import Principal, require_roles
from documents.api.clinic_access import ensure_editor, ensure_reader
from documents.api.dependencies import ConnectionDep, RuntimeDep
from documents.api.errors import ApiError, error_responses, not_found
from documents.api.schemas import LetterheadBody, LetterheadResponse
from documents.db.repository import latest_clinic_name, letterhead_row, save_letterhead, set_logo
from documents.files.sniff import sniff_image
from documents.pdf.render import DEFAULT_ACCENT, Letterhead

MAX_LOGO_BYTES: Final = 2 * 1024 * 1024
LOGO_UPLOAD_PATH: Final = r"/api/documents/clinics/[^/]+/letterhead/logo"

router = APIRouter(tags=["letterhead"])
Staff = Annotated[Principal, Depends(require_roles("vet", "admin"))]
Vet = Annotated[Principal, Depends(require_roles("vet"))]


def to_letterhead(row: dict[str, Any]) -> Letterhead:
    return Letterhead(
        clinic_name=str(row["clinic_name"]),
        address_lines=[str(line) for line in row["address_lines"]],
        phone=str(row["phone"]),
        email=str(row["email"]),
        website=str(row["website"]),
        accent_color=str(row["accent_color"]),
        footer=str(row["footer"]),
        logo=bytes(row["logo"]) if row["logo"] is not None else None,
        logo_content_type=row["logo_content_type"],
    )


async def saved_letterhead(connection: AsyncConnection, clinic_id: UUID) -> Letterhead | None:
    row = await letterhead_row(connection, clinic_id)
    return to_letterhead(row) if row is not None else None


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


@router.get(
    "/clinics/{clinic_id}/letterhead",
    response_model=LetterheadResponse,
    summary="The clinic's letterhead for PDFs; defaults until one is saved",
    responses=error_responses(401, 403),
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
    responses=error_responses(400, 401, 403),
)
async def put_letterhead(
    clinic_id: UUID, body: LetterheadBody, principal: Vet, connection: ConnectionDep, runtime: RuntimeDep
) -> LetterheadResponse:
    ensure_editor(principal, clinic_id)
    await save_letterhead(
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
    saved = await saved_letterhead(connection, clinic_id)
    if saved is None:
        raise not_found("Letterhead not found")
    return to_response(saved)


@router.put(
    "/clinics/{clinic_id}/letterhead/logo",
    response_model=LetterheadResponse,
    summary="Replace the logo (PNG or JPEG, up to 2 MB); save the letterhead first",
    responses=error_responses(400, 401, 403, 404, 411, 413, 415),
)
async def put_logo(
    clinic_id: UUID,
    principal: Vet,
    connection: ConnectionDep,
    runtime: RuntimeDep,
    file: Annotated[UploadFile, File()],
) -> LetterheadResponse:
    ensure_editor(principal, clinic_id)
    data = await file.read()
    if len(data) > MAX_LOGO_BYTES:
        raise ApiError(413, "The logo is larger than 2 MB")
    content_type = sniff_image(data)
    if content_type is None:
        raise ApiError(415, "Upload the logo as PNG or JPEG")
    if not await set_logo(connection, clinic_id, data, content_type, runtime.clock()):
        raise not_found("Save the letterhead before adding a logo")
    saved = await saved_letterhead(connection, clinic_id)
    if saved is None:
        raise not_found("Letterhead not found")
    return to_response(saved)


@router.get(
    "/clinics/{clinic_id}/letterhead/logo",
    response_class=RawResponse,
    summary="The clinic's logo",
    responses={200: {"content": {"image/png": {}, "image/jpeg": {}}}, **error_responses(401, 403, 404)},
)
async def get_logo(clinic_id: UUID, principal: Staff, connection: ConnectionDep) -> Response:
    ensure_reader(principal, clinic_id)
    saved = await saved_letterhead(connection, clinic_id)
    if saved is None or saved.logo is None or saved.logo_content_type is None:
        raise not_found("No logo")
    return Response(
        content=saved.logo, media_type=saved.logo_content_type, headers={"cache-control": "no-cache"}
    )


@router.delete(
    "/clinics/{clinic_id}/letterhead/logo",
    status_code=204,
    response_class=RawResponse,
    summary="Remove the logo",
    responses=error_responses(401, 403, 404),
)
async def delete_logo(
    clinic_id: UUID, principal: Vet, connection: ConnectionDep, runtime: RuntimeDep
) -> Response:
    ensure_editor(principal, clinic_id)
    if not await set_logo(connection, clinic_id, None, None, runtime.clock()):
        raise not_found("No letterhead")
    return Response(status_code=204)
