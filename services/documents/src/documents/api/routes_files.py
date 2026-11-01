import asyncio
import hashlib
import re
import uuid
from typing import Annotated, Final
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Response, UploadFile
from fastapi.responses import Response as RawResponse

from documents.api.auth import Principal, require_roles
from documents.api.dependencies import ConnectionDep, RuntimeDep
from documents.api.errors import ApiError, bad_request, error_responses, forbidden, not_found
from documents.api.schemas import DicomSummary, FileResponse
from documents.db.repository import (
    FileRow,
    NewFile,
    appointment_by_id,
    delete_file,
    file_by_id,
    file_bytes,
    files_for_appointment,
    files_for_pet,
    insert_file,
    pet_by_id,
)
from documents.files.previews import render
from documents.files.sniff import sniff

MAX_FILE_BYTES: Final = 25 * 1024 * 1024
FILE_UPLOAD_PATH: Final = r"/api/documents/pets/[^/]+/files"

router = APIRouter(tags=["files"])
Reader = Annotated[Principal, Depends(require_roles("owner", "vet", "admin"))]
Writer = Annotated[Principal, Depends(require_roles("owner", "vet"))]


def to_response(row: FileRow) -> FileResponse:
    dicom = (
        DicomSummary(
            modality=row.dicom_modality, body_part=row.dicom_body_part, study_date=row.dicom_study_date
        )
        if row.kind == "dicom"
        else None
    )
    return FileResponse(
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
    return cleaned[:120] or fallback


async def visible_file(connection: ConnectionDep, principal: Principal, file_id: UUID) -> FileRow:
    row = await file_by_id(connection, file_id)
    if row is None:
        raise not_found("File not found")
    pet = await pet_by_id(connection, row.pet_id)
    owner = pet.owner_user_id if pet else uuid.UUID(int=0)
    if not principal.can_see(row.clinic_id, owner):
        raise not_found("File not found")
    return row


@router.post(
    "/pets/{pet_id}/files",
    status_code=201,
    response_model=FileResponse,
    summary="Upload a scan, photo or document for a pet (JPEG, PNG, PDF or DICOM, up to 25 MB)",
    responses=error_responses(400, 401, 403, 404, 411, 413, 415),
)
async def upload_file(
    pet_id: UUID,
    principal: Writer,
    connection: ConnectionDep,
    runtime: RuntimeDep,
    file: Annotated[UploadFile, File()],
    appointment_id: Annotated[UUID | None, Form(alias="appointmentId")] = None,
    title: Annotated[str | None, Form(max_length=120)] = None,
) -> FileResponse:
    pet = await pet_by_id(connection, pet_id)
    if pet is None or not principal.can_see(pet.clinic_id, pet.owner_user_id) or principal.role == "admin":
        raise not_found("Pet not found")
    if appointment_id is not None:
        appointment = await appointment_by_id(connection, appointment_id)
        if appointment is None or appointment.pet_id != pet_id:
            raise bad_request("appointmentId: not an appointment of this pet")
    data = await file.read()
    if len(data) > MAX_FILE_BYTES:
        raise ApiError(413, "The file is larger than 25 MB")
    if not data:
        raise bad_request("file: the file is empty")
    found = sniff(data)
    if found is None:
        raise ApiError(415, "Upload a JPEG, PNG, PDF or DICOM file")
    kind, content_type = found
    try:
        rendered = await asyncio.to_thread(render, kind, data)
    except Exception as error:
        raise ApiError(415, "The file could not be read") from error
    filename = safe_filename(file.filename, f"file.{content_type.rsplit('/', 1)[-1]}")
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
            dicom_modality=rendered.dicom.modality if rendered.dicom else None,
            dicom_body_part=rendered.dicom.body_part if rendered.dicom else None,
            dicom_study_date=rendered.dicom.study_date if rendered.dicom else None,
            uploaded_by_user_id=UUID(principal.sub),
            uploaded_by_role=principal.role,
            created_at=runtime.clock(),
        ),
    )
    return to_response(row)


@router.get(
    "/pets/{pet_id}/files",
    response_model=list[FileResponse],
    summary="Files of a pet, newest first",
    responses=error_responses(401, 403, 404),
)
async def pet_files(pet_id: UUID, principal: Reader, connection: ConnectionDep) -> list[FileResponse]:
    pet = await pet_by_id(connection, pet_id)
    if pet is None or not principal.can_see(pet.clinic_id, pet.owner_user_id):
        raise not_found("Pet not found")
    return [to_response(row) for row in await files_for_pet(connection, pet_id)]


@router.get(
    "/appointments/{appointment_id}/files",
    response_model=list[FileResponse],
    summary="Files attached to an appointment",
    responses=error_responses(401, 403, 404),
)
async def appointment_files(
    appointment_id: UUID, principal: Reader, connection: ConnectionDep
) -> list[FileResponse]:
    appointment = await appointment_by_id(connection, appointment_id)
    if appointment is None or not principal.can_see(appointment.clinic_id, appointment.owner_user_id):
        raise not_found("Appointment not found")
    return [to_response(row) for row in await files_for_appointment(connection, appointment_id)]


@router.get(
    "/files/{file_id}/content",
    response_class=RawResponse,
    summary="The original file",
    responses={200: {"content": {"application/octet-stream": {}}}, **error_responses(401, 403, 404)},
)
async def file_content(file_id: UUID, principal: Reader, connection: ConnectionDep) -> Response:
    row = await visible_file(connection, principal, file_id)
    data = await file_bytes(connection, file_id, "data")
    if data is None:
        raise not_found("File not found")
    return Response(
        content=data,
        media_type=row.content_type,
        headers={
            "content-disposition": f'inline; filename="{row.filename}"',
            "cache-control": "private, max-age=3600",
        },
    )


async def image_variant(
    connection: ConnectionDep, principal: Principal, file_id: UUID, column: str
) -> Response:
    await visible_file(connection, principal, file_id)
    data = await file_bytes(connection, file_id, column)
    if data is None:
        raise not_found("This file has no image to show")
    return Response(content=data, media_type="image/png", headers={"cache-control": "private, max-age=3600"})


@router.get(
    "/files/{file_id}/preview",
    response_class=RawResponse,
    summary="A PNG of the image or scan, up to 1600 px",
    responses={200: {"content": {"image/png": {}}}, **error_responses(401, 403, 404)},
)
async def file_preview(file_id: UUID, principal: Reader, connection: ConnectionDep) -> Response:
    return await image_variant(connection, principal, file_id, "preview")


@router.get(
    "/files/{file_id}/thumbnail",
    response_class=RawResponse,
    summary="A PNG thumbnail, up to 320 px",
    responses={200: {"content": {"image/png": {}}}, **error_responses(401, 403, 404)},
)
async def file_thumbnail(file_id: UUID, principal: Reader, connection: ConnectionDep) -> Response:
    return await image_variant(connection, principal, file_id, "thumbnail")


@router.delete(
    "/files/{file_id}",
    status_code=204,
    response_class=RawResponse,
    summary="Delete a file (vet of the clinic, or the owner who uploaded it)",
    responses=error_responses(401, 403, 404),
)
async def remove_file(file_id: UUID, principal: Writer, connection: ConnectionDep) -> Response:
    row = await visible_file(connection, principal, file_id)
    if not (principal.is_vet_of(row.clinic_id) or principal.sub == str(row.uploaded_by_user_id)):
        raise forbidden("Only the clinic or the person who uploaded it can delete this file")
    await delete_file(connection, file_id)
    return Response(status_code=204)
