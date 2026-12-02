import asyncio
import hashlib
import logging
import re
import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Final
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncConnection

from documents import repository
from documents.files.previews import Rendered, render
from documents.files.sniff import FileKind, sniff
from documents.repository import (
    AppointmentRow,
    FileBlob,
    FileRow,
    NewFile,
    PetRow,
    appointment_by_id,
    file_by_id,
    file_bytes,
    insert_file,
    pet_by_id,
)
from documents.safety import UploadSafety
from petportal_service.auth import Principal, refuse_demo_upload
from petportal_service.errors import ApiError, bad_request, forbidden, not_found
from petportal_service.upload_limit import too_large_message

logger = logging.getLogger(__name__)


MAX_FILE_BYTES: Final = 25 * 1024 * 1024


MAX_FILENAME_CHARS: Final = 120


MAX_TITLE_CHARS: Final = 120


UNKNOWN_OWNER: Final = UUID(int=0)


@dataclass(frozen=True, slots=True)
class Upload:
    pet_id: UUID
    data: bytes
    filename: str | None
    appointment_id: UUID | None
    title: str | None


@dataclass(frozen=True, slots=True)
class ReadUpload:
    kind: FileKind
    content_type: str
    rendered: Rendered


def safe_filename(name: str | None, fallback: str) -> str:
    cleaned = re.sub(r"[^\w.\- ]+", "_", (name or "").rsplit("/", 1)[-1]).strip(" .")
    return cleaned[:MAX_FILENAME_CHARS] or fallback


async def visible_file(connection: AsyncConnection, principal: Principal, file_id: UUID) -> FileRow:
    row = await file_by_id(connection, file_id)
    if row is None:
        raise not_found("File not found")
    pet = await pet_by_id(connection, row.pet_id)
    owner = pet.owner_user_id if pet else UNKNOWN_OWNER
    if not principal.can_see(row.clinic_id, owner):
        raise not_found("File not found")
    return row


async def visible_pet(connection: AsyncConnection, principal: Principal, pet_id: UUID) -> PetRow:
    pet = await pet_by_id(connection, pet_id)
    if pet is None or not principal.can_see(pet.clinic_id, pet.owner_user_id):
        raise not_found("Pet not found")
    return pet


async def visible_appointment(
    connection: AsyncConnection, principal: Principal, appointment_id: UUID
) -> AppointmentRow:
    appointment = await appointment_by_id(connection, appointment_id)
    if appointment is None or not principal.can_see(appointment.clinic_id, appointment.owner_user_id):
        raise not_found("Appointment not found")
    return appointment


async def ensure_appointment_of_pet(connection: AsyncConnection, appointment_id: UUID, pet_id: UUID) -> None:
    appointment = await appointment_by_id(connection, appointment_id)
    if appointment is None or appointment.pet_id != pet_id:
        raise bad_request("appointmentId: not an appointment of this pet")


async def read_upload(data: bytes) -> ReadUpload:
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
    return ReadUpload(kind=kind, content_type=content_type, rendered=rendered)


def new_file(principal: Principal, pet: PetRow, upload: Upload, read: ReadUpload, now: datetime) -> NewFile:
    filename = safe_filename(upload.filename, f"file.{read.content_type.rsplit('/', 1)[-1]}")
    dicom = read.rendered.dicom
    return NewFile(
        id=uuid.uuid4(),
        clinic_id=pet.clinic_id,
        pet_id=upload.pet_id,
        appointment_id=upload.appointment_id,
        title=(upload.title or "").strip() or filename,
        filename=filename,
        content_type=read.content_type,
        kind=read.kind,
        sha256=hashlib.sha256(upload.data).hexdigest(),
        data=upload.data,
        preview=read.rendered.preview,
        thumbnail=read.rendered.thumbnail,
        dicom_modality=dicom.modality if dicom else None,
        dicom_body_part=dicom.body_part if dicom else None,
        dicom_study_date=dicom.study_date if dicom else None,
        uploaded_by_user_id=UUID(principal.sub),
        uploaded_by_role=principal.role,
        created_at=now,
    )


async def store_upload(
    connection: AsyncConnection, principal: Principal, upload: Upload, now: datetime
) -> FileRow:
    pet = await visible_pet(connection, principal, upload.pet_id)
    if upload.appointment_id is not None:
        await ensure_appointment_of_pet(connection, upload.appointment_id, upload.pet_id)
    read = await read_upload(upload.data)
    return await insert_file(connection, new_file(principal, pet, upload, read, now))


async def original(connection: AsyncConnection, principal: Principal, file_id: UUID) -> tuple[FileRow, bytes]:
    row = await visible_file(connection, principal, file_id)
    data = await file_bytes(connection, file_id, "data")
    if data is None:
        raise not_found("File not found")
    return row, data


async def image(connection: AsyncConnection, principal: Principal, file_id: UUID, column: FileBlob) -> bytes:
    await visible_file(connection, principal, file_id)
    data = await file_bytes(connection, file_id, column)
    if data is None:
        raise not_found("This file has no image to show")
    return data


async def delete(connection: AsyncConnection, principal: Principal, file_id: UUID) -> None:
    row = await visible_file(connection, principal, file_id)
    if not (principal.is_vet_of(row.clinic_id) or principal.sub == str(row.uploaded_by_user_id)):
        raise forbidden("Only the clinic or the person who uploaded it can delete this file")
    await repository.delete_file(connection, file_id)


async def upload(
    connection: AsyncConnection, principal: Principal, upload: Upload, safety: UploadSafety, now: datetime
) -> FileRow:
    refuse_demo_upload(principal)
    await visible_pet(connection, principal, upload.pet_id)
    await safety.check(upload.data)
    return await store_upload(connection, principal, upload, now)


async def pet_files(connection: AsyncConnection, principal: Principal, pet_id: UUID) -> list[FileRow]:
    await visible_pet(connection, principal, pet_id)
    return await repository.files_for_pet(connection, pet_id)


async def appointment_files(
    connection: AsyncConnection, principal: Principal, appointment_id: UUID
) -> list[FileRow]:
    await visible_appointment(connection, principal, appointment_id)
    return await repository.files_for_appointment(connection, appointment_id)
