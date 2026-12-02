from pydantic import ConfigDict, Field

from documents.pdfs.render import DEFAULT_ACCENT
from petportal_service.models import CamelModel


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
