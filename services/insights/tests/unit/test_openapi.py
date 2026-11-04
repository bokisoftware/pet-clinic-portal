import json
import sys
from pathlib import Path

import pytest

from insights.openapi_export import main, openapi_document


def test_committed_openapi_document_is_current() -> None:
    committed = Path(__file__).resolve().parents[2] / "openapi.json"
    document = openapi_document()
    assert committed.read_text(encoding="utf-8") == document
    paths = json.loads(document)["paths"]
    for path in (
        "/api/insights/appointments/risk",
        "/api/insights/pets/{pet_id}/weight-trend",
        "/api/insights/clinics/{clinic_id}/forecast",
        "/api/insights/records/extract",
        "/api/insights/model",
    ):
        assert path in paths


def test_every_operation_has_a_verb_first_camel_case_id() -> None:
    document = json.loads(openapi_document())
    ids = [
        operation["operationId"] for methods in document["paths"].values() for operation in methods.values()
    ]
    assert ids == [
        "getHealth",
        "listAppointmentRisks",
        "getPetWeightTrend",
        "getClinicForecast",
        "getClinicNoShowStats",
        "getClinicRetention",
        "getClinicWeeklyAnomalies",
        "getModelMetadata",
        "extractRecords",
    ]
    schemas = document["components"]["schemas"]
    for name in (
        "RiskLevel",
        "WeightVerdict",
        "RecordCandidate",
        "LabFlag",
        "ImagingModality",
        "AnomalyMetric",
    ):
        assert name in schemas
    assert schemas["ExtractResponse"]["properties"]["records"]["items"] == {
        "$ref": "#/components/schemas/RecordCandidate"
    }


def test_openapi_export_writes_the_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    target = tmp_path / "openapi.json"
    monkeypatch.setattr(sys, "argv", ["export", str(target)])
    main()
    assert json.loads(target.read_text())["info"]["title"] == "Pet Portal insights"
