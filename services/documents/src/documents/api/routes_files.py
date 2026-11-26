from typing import Annotated, Final
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Response, UploadFile

from documents.api.dependencies import ConnectionDep, RuntimeDep
from documents.api.responses import PNG_MEDIA_TYPE, PRIVATE_CACHE, binary_content, inline_file, no_content
from documents.api.schemas import DicomSummary, StoredFileResponse
from documents.db.repository import FileRow, files_for_appointment, files_for_pet
from documents.files import storage
from documents.files.previews import PREVIEW_MAX_PX, THUMBNAIL_MAX_PX
from documents.files.storage import MAX_FILE_BYTES, MAX_TITLE_CHARS, Upload
from petportal_service.auth import Principal, refuse_demo_upload, require_roles
from petportal_service.errors import error_responses
from petportal_service.upload_limit import size_label

FILE_UPLOAD_PATH: Final = r"/api/documents/pets/[^/]+/files"

router = APIRouter(tags=["files"])
Reader = Annotated[Principal, Depends(require_roles("owner", "vet", "admin"))]
Writer = Annotated[Principal, Depends(require_roles("owner", "vet"))]


def to_response(row: FileRow) -> StoredFileResponse:
    dicom = (
        DicomSummary(
            modality=row.dicom_modality, body_part=row.dicom_body_part, study_date=row.dicom_study_date
        )
        if row.kind == "dicom"
        else None
    )
    return StoredFileResponse(
        id=row.id,
        pet_id=row.pet_id,
        appointment_id=row.appointment_id,
        clinic_id=row.clinic_id,
        title=row.title,
        filename=row.filename,
        content_type=row.content_type,
        kind=row.kind,
        size_bytes=row.size_bytes,
        has_preview=row.has_preview,
        uploaded_by_user_id=row.uploaded_by_user_id,
        uploaded_by_role=row.uploaded_by_role,
        created_at=row.created_at,
        dicom=dicom,
    )


@router.post(
    "/pets/{pet_id}/files",
    status_code=201,
    response_model=StoredFileResponse,
    summary=(
        "Upload a scan, photo or document for a pet "
        f"(JPEG, PNG, PDF or DICOM, up to {size_label(MAX_FILE_BYTES)})"
    ),
    responses=error_responses(400, 401, 403, 404, 411, 413, 415, 503),
)
async def upload_file(
    pet_id: UUID,
    principal: Writer,
    connection: ConnectionDep,
    runtime: RuntimeDep,
    file: Annotated[UploadFile, File()],
    appointment_id: Annotated[UUID | None, Form()] = None,
    title: Annotated[str | None, Form(max_length=MAX_TITLE_CHARS)] = None,
) -> StoredFileResponse:
    refuse_demo_upload(principal)
    upload = Upload(
        pet_id=pet_id,
        data=await file.read(),
        filename=file.filename,
        appointment_id=appointment_id,
        title=title,
    )
    await storage.visible_pet(connection, principal, pet_id)
    await runtime.safety.check(upload.data)
    row = await storage.store_upload(connection, principal, upload, runtime.clock())
    return to_response(row)


@router.get(
    "/pets/{pet_id}/files",
    response_model=list[StoredFileResponse],
    summary="Files of a pet, newest first",
    responses=error_responses(400, 401, 403, 404, 503),
)
async def list_pet_files(
    pet_id: UUID, principal: Reader, connection: ConnectionDep
) -> list[StoredFileResponse]:
    await storage.visible_pet(connection, principal, pet_id)
    return [to_response(row) for row in await files_for_pet(connection, pet_id)]


@router.get(
    "/appointments/{appointment_id}/files",
    response_model=list[StoredFileResponse],
    summary="Files attached to an appointment",
    responses=error_responses(400, 401, 403, 404, 503),
)
async def list_appointment_files(
    appointment_id: UUID, principal: Reader, connection: ConnectionDep
) -> list[StoredFileResponse]:
    await storage.visible_appointment(connection, principal, appointment_id)
    return [to_response(row) for row in await files_for_appointment(connection, appointment_id)]


@router.get(
    "/files/{file_id}/content",
    response_class=Response,
    summary="The original file",
    responses={
        200: binary_content("application/octet-stream"),
        **error_responses(400, 401, 403, 404, 503),
    },
)
async def get_file_content(file_id: UUID, principal: Reader, connection: ConnectionDep) -> Response:
    row, data = await storage.original(connection, principal, file_id)
    return inline_file(data, row.content_type, row.filename, PRIVATE_CACHE)


@router.get(
    "/files/{file_id}/preview",
    response_class=Response,
    summary=f"A PNG of the image or scan, up to {PREVIEW_MAX_PX} px",
    responses={200: binary_content(PNG_MEDIA_TYPE), **error_responses(400, 401, 403, 404, 503)},
)
async def get_file_preview(file_id: UUID, principal: Reader, connection: ConnectionDep) -> Response:
    data = await storage.image(connection, principal, file_id, "preview")
    return Response(content=data, media_type=PNG_MEDIA_TYPE, headers={"cache-control": PRIVATE_CACHE})


@router.get(
    "/files/{file_id}/thumbnail",
    response_class=Response,
    summary=f"A PNG thumbnail, up to {THUMBNAIL_MAX_PX} px",
    responses={200: binary_content(PNG_MEDIA_TYPE), **error_responses(400, 401, 403, 404, 503)},
)
async def get_file_thumbnail(file_id: UUID, principal: Reader, connection: ConnectionDep) -> Response:
    data = await storage.image(connection, principal, file_id, "thumbnail")
    return Response(content=data, media_type=PNG_MEDIA_TYPE, headers={"cache-control": PRIVATE_CACHE})


@router.delete(
    "/files/{file_id}",
    status_code=204,
    response_class=Response,
    summary="Delete a file (vet of the clinic, or the owner who uploaded it)",
    responses=error_responses(400, 401, 403, 404, 503),
)
async def delete_file(file_id: UUID, principal: Writer, connection: ConnectionDep) -> Response:
    await storage.delete(connection, principal, file_id)
    return no_content()
