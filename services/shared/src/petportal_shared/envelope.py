from typing import Any, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

type EventSource = Literal[
    "/petportal/api", "/petportal/billing", "/petportal/insights", "/petportal/campaigns"
]


class CloudEvent(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    specversion: Literal["1.0"]
    id: UUID
    source: EventSource
    type: str = Field(pattern=r"^petportal\.[a-z_]+\.[a-z_]+\.v[0-9]+$")
    time: AwareDatetime
    subject: str
    datacontenttype: Literal["application/json"]
    data: dict[str, Any]


def parse_envelope(raw: bytes | str) -> CloudEvent:
    return CloudEvent.model_validate_json(raw)
