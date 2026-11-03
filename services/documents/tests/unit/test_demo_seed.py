from datetime import UTC, datetime
from typing import Any

from documents.demo_seed import demo_file_id, document_title, uploaded_at
from tests.factories import APPOINTMENT_ID

FALLBACK = datetime(2026, 1, 1, tzinfo=UTC)


def imaging(modality: str) -> dict[str, Any]:
    return {"records": [{"kind": "imaging", "data": {"modality": modality}}, {"kind": "weight", "data": {}}]}


def test_file_ids_are_stable_per_appointment_and_kind() -> None:
    assert demo_file_id(APPOINTMENT_ID, "lab") == demo_file_id(APPOINTMENT_ID, "lab")
    assert demo_file_id(APPOINTMENT_ID, "lab") != demo_file_id(APPOINTMENT_ID, "vaccination")


def test_titles_follow_the_kind_and_the_imaging_modality() -> None:
    assert document_title("lab", {}) == "Lab results"
    assert document_title("vaccination", {}) == "Vaccination certificate"
    assert document_title("imaging", imaging("xray")) == "X-ray report"
    assert document_title("imaging", imaging("ultrasound")) == "Imaging report"


def test_the_upload_time_follows_the_visit() -> None:
    ends = {"appointment": {"startsAt": "2026-11-02T09:30:00Z", "endsAt": "2026-11-02T10:00:00Z"}}
    starts = {"appointment": {"startsAt": "2026-11-02T09:30:00Z"}}
    assert uploaded_at(ends, FALLBACK) == datetime(2026, 11, 2, 10, 30, tzinfo=UTC)
    assert uploaded_at(starts, FALLBACK) == datetime(2026, 11, 2, 10, 30, tzinfo=UTC)
    assert uploaded_at({}, FALLBACK) == FALLBACK
