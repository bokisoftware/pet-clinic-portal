from uuid import UUID

from pydantic import ConfigDict, Field

from documents.pdfs.kinds import TemplateKind, TemplateSection
from documents.pdfs.snippets import MAX_SNIPPET_CHARS
from petportal_service.models import CamelModel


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
