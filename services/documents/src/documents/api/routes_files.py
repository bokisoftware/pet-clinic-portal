import asyncio
import hashlib
import logging
import re
import uuid
from typing import Annotated, Final
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Response, UploadFile

from documents.api.dependencies import ConnectionDep, RuntimeDep
from documents.api.responses import PNG_MEDIA_TYPE, PRIVATE_CACHE, binary_content, inline_file, no_content
from documents.api.schemas import DicomSummary, StoredFileResponse
from documents.db import repository
from documents.db.repository import (
    FileBlob,
    FileRow,
    NewFile,
    PetRow,
    appointment_by_id,
    file_by_id,
    file_bytes,
    files_for_appointment,
    files_for_pet,
    insert_file,
    pet_by_id,
)
from documents.files.previews import PREVIEW_MAX_PX, THUMBNAIL_MAX_PX, Rendered, render
from documents.files.sniff import FileKind, sniff
from petportal_shared.auth import Principal, require_roles
from petportal_shared.errors import ApiError, bad_request, error_responses, forbidden, not_found
from petportal_shared.upload_limit import size_label, too_large_message

logger = logging.getLogger(__name__)

MAX_FILE_BYTES: Final = 25 * 1024 * 1024
MAX_FILENAME_CHARS: Final = 120
MAX_TITLE_CHARS: Final = 120
FILE_UPLOAD_PATH: Final = r"/api/documents/pets/[^/]+/files"
UNKNOWN_OWNER: Final = UUID(int=0)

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


def safe_filename(name: str | None, fallback: str) -> str:
    cleaned = re.sub(r"[^\w.\- ]+", "_", (name or "").rsplit("/", 1)[-1]).strip(" .")
    return cleaned[:MAX_FILENAME_CHARS] or fallback


async def visible_file(connection: ConnectionDep, principal: Principal, file_id: UUID) -> FileRow:
    row = await file_by_id(connection, file_id)
    if row is None:
        raise not_found("File not found")
    pet = await pet_by_id(connection, row.pet_id)
    owner = pet.owner_user_id if pet else UNKNOWN_OWNER
    if not principal.can_see(row.clinic_id, owner):
        raise not_found("File not found")
    return row


async def visible_pet(connection: ConnectionDep, principal: Principal, pet_id: UUID) -> PetRow:
    pet = await pet_by_id(connection, pet_id)
    if pet is None or not principal.can_see(pet.clinic_id, pet.owner_user_id):
        raise not_found("Pet not found")
    return pet


async def ensure_appointment_of_pet(connection: ConnectionDep, appointment_id: UUID, pet_id: UUID) -> None:
    appointment = await appointment_by_id(connection, appointment_id)
    if appointment is None or appointment.pet_id != pet_id:
        raise bad_request("appointmentId: not an appointment of this pet")


async def read_upload(file: UploadFile) -> tuple[bytes, FileKind, str, Rendered]:
    data = await file.read()
    if len(data) > MAX_FILE_BYTES:
        raise ApiError(413, too_large_message(MAX_FILE_BYTES))
    if not data:
        raise bad_request("file: the file is empty")
    found = sniff(data)
    if found is None:
        raise ApiError(415, "Upload a JPEG, PNG, PDF or DICOM file")
    kind, content_type = found
    try:
        rendered = await asyncio.to_thread(render, kind, data)
    except Exception as error:
        logger.info("upload could not be rendered", extra={"kind": kind, "error": str(error)})
        raise ApiError(415, "The file could not be read") from error
    return data, kind, content_type, rendered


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
    appointment_id: Annotated[UUID | None, Form(alias="appointmentId")] = None,
    title: Annotated[str | None, Form(max_length=MAX_TITLE_CHARS)] = None,
) -> StoredFileResponse:
    pet = await visible_pet(connection, principal, pet_id)
    if appointment_id is not None:
        await ensure_appointment_of_pet(connection, appointment_id, pet_id)
    data, kind, content_type, rendered = await read_upload(file)
    filename = safe_filename(file.filename, f"file.{content_type.rsplit('/', 1)[-1]}")
    dicom = rendered.dicom
    row = await insert_file(
        connection,
        NewFile(
            id=uuid.uuid4(),
            clinic_id=pet.clinic_id,
            pet_id=pet_id,
            appointment_id=appointment_id,
            title=(title or "").strip() or filename,
            filename=filename,
            content_type=content_type,
            kind=kind,
            sha256=hashlib.sha256(data).hexdigest(),
            data=data,
            preview=rendered.preview,
            thumbnail=rendered.thumbnail,
            dicom_modality=dicom.modality if dicom else None,
            dicom_body_part=dicom.body_part if dicom else None,
            dicom_study_date=dicom.study_date if dicom else None,
            uploaded_by_user_id=UUID(principal.sub),
            uploaded_by_role=principal.role,
            created_at=runtime.clock(),
        ),
    )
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
    await visible_pet(connection, principal, pet_id)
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
    appointment = await appointment_by_id(connection, appointment_id)
    if appointment is None or not principal.can_see(appointment.clinic_id, appointment.owner_user_id):
        raise not_found("Appointment not found")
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
    row = await visible_file(connection, principal, file_id)
    data = await file_bytes(connection, file_id, "data")
    if data is None:
        raise not_found("File not found")
    return inline_file(data, row.content_type, row.filename, PRIVATE_CACHE)


async def image_variant(
    connection: ConnectionDep, principal: Principal, file_id: UUID, column: FileBlob
) -> Response:
    await visible_file(connection, principal, file_id)
    data = await file_bytes(connection, file_id, column)
    if data is None:
        raise not_found("This file has no image to show")
    return Response(content=data, media_type=PNG_MEDIA_TYPE, headers={"cache-control": PRIVATE_CACHE})


@router.get(
    "/files/{file_id}/preview",
    response_class=Response,
    summary=f"A PNG of the image or scan, up to {PREVIEW_MAX_PX} px",
    responses={200: binary_content(PNG_MEDIA_TYPE), **error_responses(400, 401, 403, 404, 503)},
)
async def get_file_preview(file_id: UUID, principal: Reader, connection: ConnectionDep) -> Response:
    return await image_variant(connection, principal, file_id, "preview")


@router.get(
    "/files/{file_id}/thumbnail",
    response_class=Response,
    summary=f"A PNG thumbnail, up to {THUMBNAIL_MAX_PX} px",
    responses={200: binary_content(PNG_MEDIA_TYPE), **error_responses(400, 401, 403, 404, 503)},
)
async def get_file_thumbnail(file_id: UUID, principal: Reader, connection: ConnectionDep) -> Response:
    return await image_variant(connection, principal, file_id, "thumbnail")


@router.delete(
    "/files/{file_id}",
    status_code=204,
    response_class=Response,
    summary="Delete a file (vet of the clinic, or the owner who uploaded it)",
    responses=error_responses(400, 401, 403, 404, 503),
)
async def delete_file(file_id: UUID, principal: Writer, connection: ConnectionDep) -> Response:
    row = await visible_file(connection, principal, file_id)
    if not (principal.is_vet_of(row.clinic_id) or principal.sub == str(row.uploaded_by_user_id)):
        raise forbidden("Only the clinic or the person who uploaded it can delete this file")
    await repository.delete_file(connection, file_id)
    return no_content()
