from datetime import datetime
from uuid import UUID, uuid4

from insights.events.payloads import OutboundPayload
from insights.events.types import INSIGHTS_SOURCE
from petportal_service.envelope import CloudEvent


def build_insight_event(
    event_type: str, subject: str, payload: OutboundPayload, time: datetime, event_id: UUID | None = None
) -> CloudEvent:
    return CloudEvent(
        specversion="1.0",
        id=event_id or uuid4(),
        source=INSIGHTS_SOURCE,
        type=event_type,
        time=time,
        subject=subject,
        datacontenttype="application/json",
        data=payload.to_wire(),
    )


def encode_event(event: CloudEvent) -> bytes:
    return event.model_dump_json().encode()
