from typing import Annotated, Final
from uuid import UUID

from fastapi import APIRouter, Depends, File, Response, UploadFile

from documents.dependencies import ConnectionDep, RuntimeDep
from documents.letterheads import service
from documents.letterheads.schemas import LetterheadBody, LetterheadResponse
from documents.letterheads.service import MAX_LOGO_BYTES, NewLogo
from documents.letterheads.utils import letterhead_response, letterhead_text
from documents.responses import NO_CACHE, binary_content, no_content
from petportal_service.auth import Principal, require_roles
from petportal_service.errors import error_responses
from petportal_service.upload_limit import size_label

LOGO_UPLOAD_PATH: Final = r"/api/documents/clinics/[^/]+/letterhead/logo"


router = APIRouter(tags=["letterhead"])


Staff = Annotated[Principal, Depends(require_roles("vet", "admin"))]


Vet = Annotated[Principal, Depends(require_roles("vet"))]


@router.get(
    "/clinics/{clinic_id}/letterhead",
    summary="The clinic's letterhead for PDFs; defaults until one is saved",
    responses=error_responses(400, 401, 403, 503),
)
async def get_letterhead(clinic_id: UUID, principal: Staff, connection: ConnectionDep) -> LetterheadResponse:
    return letterhead_response(await service.letterhead_of(connection, principal, clinic_id))


@router.put(
    "/clinics/{clinic_id}/letterhead",
    summary="Save the clinic's letterhead (vets of the clinic)",
    responses=error_responses(400, 401, 403, 503),
)
async def save_letterhead(
    clinic_id: UUID, body: LetterheadBody, principal: Vet, connection: ConnectionDep, runtime: RuntimeDep
) -> LetterheadResponse:
    return letterhead_response(
        await service.save_letterhead(
            connection, principal, clinic_id, letterhead_text(body), runtime.clock()
        )
    )


@router.put(
    "/clinics/{clinic_id}/letterhead/logo",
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
    logo = NewLogo(data=await file.read(MAX_LOGO_BYTES + 1), safety=runtime.safety, now=runtime.clock())
    return letterhead_response(await service.replace_logo(connection, principal, clinic_id, logo))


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
    logo, content_type = await service.logo_of(connection, principal, clinic_id)
    return Response(content=logo, media_type=content_type, headers={"cache-control": NO_CACHE})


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
    await service.remove_logo(connection, principal, clinic_id, runtime.clock())
    return no_content()
