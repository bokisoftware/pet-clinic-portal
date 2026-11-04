from datetime import date, datetime
from typing import Final, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from documents.pdf.builders import TemplateKind, TemplateSection
from documents.pdf.render import DEFAULT_ACCENT
from documents.pdf.snippets import MAX_SNIPPET_CHARS

type ServiceStatus = Literal["ok", "degraded", "down"]
type DatabaseStatus = Literal["up", "down"]
type FileKind = Literal["image", "pdf", "dicom"]
type UploaderRole = Literal["owner", "vet"]


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class KafkaHealth(CamelModel):
    state: str
    last_error: str | None
    processed: int
    skipped: int
    duplicates: int


class HealthResponse(CamelModel):
    status: ServiceStatus
    database: DatabaseStatus
    kafka: KafkaHealth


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


class LetterheadBody(CamelModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    clinic_name: str = Field(min_length=1, max_length=120)
    address_lines: list[str] = Field(default_factory=list, max_length=4)
    phone: str = Field(default="", max_length=60)
    email: str = Field(default="", max_length=120)
    website: str = Field(default="", max_length=120)
    accent_color: str = Field(default=DEFAULT_ACCENT, pattern=r"^#[0-9a-fA-F]{6}$")
    footer: str = Field(default="", max_length=200)


class LetterheadResponse(LetterheadBody):
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    has_logo: bool


class TemplateBody(CamelModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    kind: TemplateKind
    name: str = Field(min_length=1, max_length=80)
    is_default: bool = False
    intro: str = Field(default="", max_length=MAX_SNIPPET_CHARS)
    closing: str = Field(default="", max_length=MAX_SNIPPET_CHARS)
    sections: list[TemplateSection] = Field(min_length=1, max_length=12)


class TemplatePatch(CamelModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str | None = Field(default=None, min_length=1, max_length=80)
    is_default: bool | None = None
    intro: str | None = Field(default=None, max_length=MAX_SNIPPET_CHARS)
    closing: str | None = Field(default=None, max_length=MAX_SNIPPET_CHARS)
    sections: list[TemplateSection] | None = Field(default=None, min_length=1, max_length=12)


class TemplateResponse(CamelModel):
    id: UUID
    clinic_id: UUID
    kind: TemplateKind
    name: str
    is_default: bool
    intro: str
    closing: str
    sections: list[TemplateSection]
