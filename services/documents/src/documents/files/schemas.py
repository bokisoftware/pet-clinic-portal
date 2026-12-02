from datetime import date, datetime
from typing import Final, Literal
from uuid import UUID

from pydantic import ConfigDict

from documents.files.sniff import FileKind
from petportal_service.models import CamelModel

type UploaderRole = Literal["owner", "vet"]


class DicomSummary(CamelModel):
    modality: str | None
    body_part: str | None
    study_date: date | None


OPENAPI_FILE_SCHEMA: Final = "FileResponse"


class StoredFileResponse(CamelModel):
    __qualname__ = OPENAPI_FILE_SCHEMA
    model_config = ConfigDict(title=OPENAPI_FILE_SCHEMA)

    id: UUID
    pet_id: UUID
    appointment_id: UUID | None
    clinic_id: UUID
    title: str
    filename: str
    content_type: str
    kind: FileKind
    size_bytes: int
    has_preview: bool
    uploaded_by_user_id: UUID
    uploaded_by_role: UploaderRole
    created_at: datetime
    dicom: DicomSummary | None
