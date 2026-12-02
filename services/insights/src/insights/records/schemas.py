from insights.records.candidates import RecordCandidate
from petportal_service.models import CamelModel


class ExtractResponse(CamelModel):
    records: list[RecordCandidate]
    dropped: int
    source_chars: int
    truncated: bool
