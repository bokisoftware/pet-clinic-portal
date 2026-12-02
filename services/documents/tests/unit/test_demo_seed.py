from datetime import UTC, datetime

from documents.demo_seed.seed import demo_file_id, document_title, uploaded_at
from documents.upstream.schemas import ReportData
from tests.factories import APPOINTMENT_ID, report_data, typed_report


def imaging(modality: str) -> ReportData:
    return typed_report(
        records=[
            {
                "kind": "imaging",
                "occurredAt": "2026-11-02T09:44:00Z",
                "data": {"modality": modality, "region": "Chest", "findings": "Clear."},
            },
            {"kind": "weight", "occurredAt": "2026-11-02T09:45:00Z", "data": {"kg": 12.5}},
        ]
    )


def test_file_ids_are_stable_per_appointment_and_kind() -> None:
    assert demo_file_id(APPOINTMENT_ID, "lab") == demo_file_id(APPOINTMENT_ID, "lab")
    assert demo_file_id(APPOINTMENT_ID, "lab") != demo_file_id(APPOINTMENT_ID, "vaccination")


def test_titles_follow_the_kind_and_the_imaging_modality() -> None:
    assert document_title("lab", typed_report()) == "Lab results"
    assert document_title("vaccination", typed_report()) == "Vaccination certificate"
    assert document_title("imaging", imaging("xray")) == "X-ray report"
    assert document_title("imaging", imaging("ultrasound")) == "Imaging report"


def test_the_upload_time_follows_the_visit() -> None:
    assert uploaded_at(typed_report()) == datetime(2026, 11, 2, 10, 30, tzinfo=UTC)
    data = report_data()
    data["appointment"] = {**data["appointment"], "endsAt": None}
    assert uploaded_at(ReportData.model_validate(data)) == datetime(2026, 11, 2, 10, 30, tzinfo=UTC)
