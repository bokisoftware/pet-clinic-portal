from collections.abc import AsyncIterator
from datetime import timedelta
from uuid import uuid4

import pytest

from insights.llm.client import LlmError
from insights.records_import.source_text import MAX_UPLOAD_BYTES
from tests.factories import (
    CLINIC_ID,
    NOW,
    OTHER_CLINIC_ID,
    OWNER_USER_ID,
    appointment,
    appointment_event,
    bearer,
    synthetic_history,
    weight_event,
)
from tests.integration.conftest import ApiHarness
from tests.pdf_builder import minimal_pdf, slow_pdf

VET = bearer("vet")
ADMIN = bearer("admin", sub="admin", clinic_id=None)
OWNER = bearer("owner", sub=OWNER_USER_ID)
DEMO_VET = bearer("vet", demo="session-1")
DEMO_ADMIN = bearer("admin", demo="session-1")
SERVICE = bearer("service", sub="api", clinic_id=None)
OTHER_VET = bearer("vet", clinic_id=OTHER_CLINIC_ID)


async def test_health_without_kafka_is_ok(api: ApiHarness) -> None:
    for path in ("/health", "/api/insights/health"):
        response = await api.client.get(path)
        assert response.status_code == 200
        body = response.json()
        assert body["status"] == "ok"
        assert body["database"] == "up"
        assert body["kafka"]["state"] == "disabled"
        assert body["modelTrained"] is False
        assert body["outboxPending"] == 0


async def test_openapi_and_docs_are_served_under_the_prefix(api: ApiHarness) -> None:
    spec = (await api.client.get("/api/insights/openapi.json")).json()
    assert "/api/insights/appointments/risk" in spec["paths"]
    assert "/api/insights/records/extract" in spec["paths"]
    assert (await api.client.get("/api/insights/docs")).status_code == 200


@pytest.mark.parametrize(
    ("headers", "status", "code"),
    [
        ({}, 401, "UNAUTHORIZED"),
        ({"authorization": "Bearer nope"}, 401, "UNAUTHORIZED"),
        ({"authorization": "Basic abc"}, 401, "UNAUTHORIZED"),
        (OWNER, 403, "FORBIDDEN"),
    ],
)
async def test_risk_auth_errors(api: ApiHarness, headers: dict[str, str], status: int, code: str) -> None:
    response = await api.client.get(f"/api/insights/appointments/risk?ids={uuid4()}", headers=headers)
    assert response.status_code == status
    assert response.json()["code"] == code


async def test_unknown_route_uses_error_shape(api: ApiHarness) -> None:
    response = await api.client.get("/api/insights/nothing")
    assert response.status_code == 404
    assert response.json().items() >= {"code": "NOT_FOUND", "detail": "Not Found"}.items()


@pytest.mark.parametrize("ids", ["", " , ", "not-a-uuid", ",".join(str(uuid4()) for _ in range(201))])
async def test_risk_rejects_bad_ids(api: ApiHarness, ids: str) -> None:
    response = await api.client.get("/api/insights/appointments/risk", params={"ids": ids}, headers=VET)
    assert response.status_code == 400
    assert response.json()["code"] == "VALIDATION_ERROR"


async def test_missing_ids_parameter_is_a_validation_error(api: ApiHarness) -> None:
    response = await api.client.get("/api/insights/appointments/risk", headers=VET)
    assert response.status_code == 400
    assert response.json()["detail"].startswith("ids")


async def test_risk_uses_base_rate_until_trained_then_the_model(api: ApiHarness) -> None:
    upcoming = appointment()
    elsewhere = appointment(clinic_id=OTHER_CLINIC_ID)
    for record in (upcoming, elsewhere):
        await api.project(appointment_event(record))
    ids = f"{upcoming.appointment_id},{uuid4()},{elsewhere.appointment_id}"
    response = await api.client.get(f"/api/insights/appointments/risk?ids={ids}", headers=VET)
    assert response.status_code == 200
    [only] = response.json()
    assert only == {
        "appointmentId": str(upcoming.appointment_id),
        "probability": 0.08,
        "level": "low",
        "topFactors": [],
    }
    for record in synthetic_history(500):
        await api.project(appointment_event(record))
    await api.runtime.trainer.train_once()
    for headers in (ADMIN, SERVICE):
        response = await api.client.get(f"/api/insights/appointments/risk?ids={ids}", headers=headers)
        body = response.json()
        assert [item["appointmentId"] for item in body] == [
            str(upcoming.appointment_id),
            str(elsewhere.appointment_id),
        ]
        assert len(body[0]["topFactors"]) == 3
        assert 0 < body[0]["probability"] < 1


async def test_weight_trend_access_and_shape(api: ApiHarness) -> None:
    pet_id = uuid4()
    for offset, kg in enumerate([30.0, 30.5, 31.0, 31.5, 35.0]):
        await api.project(weight_event(pet_id, kg, NOW - timedelta(days=30 * (4 - offset))))
    for headers in (VET, ADMIN, OWNER):
        response = await api.client.get(f"/api/insights/pets/{pet_id}/weight-trend", headers=headers)
        assert response.status_code == 200
    body = response.json()
    assert body["points"] == 5
    assert body["lastKg"] == 35.0
    assert body["anomaly"] is True
    assert body["verdict"] == "gaining"
    assert len(body["projection"]) == 7
    assert body["expectedKg"] == pytest.approx(32.0, abs=0.1)
    for headers in (OTHER_VET, bearer("owner", sub=uuid4())):
        response = await api.client.get(f"/api/insights/pets/{pet_id}/weight-trend", headers=headers)
        assert response.status_code == 404
    assert (
        await api.client.get(f"/api/insights/pets/{pet_id}/weight-trend", headers=SERVICE)
    ).status_code == 403


async def test_weight_trend_for_pet_known_only_from_appointments(api: ApiHarness) -> None:
    record = appointment()
    await api.project(appointment_event(record))
    response = await api.client.get(f"/api/insights/pets/{record.pet_id}/weight-trend", headers=OWNER)
    assert response.status_code == 200
    assert response.json()["points"] == 0
    assert response.json()["verdict"] is None
    missing = await api.client.get(f"/api/insights/pets/{uuid4()}/weight-trend", headers=ADMIN)
    assert missing.status_code == 404
    bad = await api.client.get("/api/insights/pets/not-a-uuid/weight-trend", headers=ADMIN)
    assert bad.status_code == 400


async def test_forecast_and_no_show_stats(api: ApiHarness) -> None:
    for record in synthetic_history(300):
        await api.project(appointment_event(record))
    await api.project(appointment_event(appointment(starts_at=NOW + timedelta(days=1))))
    forecast = await api.client.get(f"/api/insights/clinics/{CLINIC_ID}/forecast", headers=VET)
    assert forecast.status_code == 200
    body = forecast.json()
    assert body["timezone"] == "Europe/Berlin"
    assert body["clinicName"] == "North Paws Veterinary Clinic"
    assert len(body["days"]) == 28
    assert len(body["actuals"]) == 56
    assert len(body["weekdayAverages"]) == 7
    assert body["days"][0]["booked"] == 1
    assert body["interval"] == 0.8
    stats = await api.client.get(f"/api/insights/clinics/{CLINIC_ID}/no-show-stats", headers=ADMIN)
    assert stats.status_code == 200
    payload = stats.json()
    assert payload["overall"]["finished"] > 200
    assert len(payload["byWeekday"]) == 7
    assert len(payload["byLeadTime"]) == 4
    assert len(payload["byMonth"]) == 12
    for path in ("forecast", "no-show-stats"):
        assert (
            await api.client.get(f"/api/insights/clinics/{CLINIC_ID}/{path}", headers=OTHER_VET)
        ).status_code == 403
        assert (
            await api.client.get(f"/api/insights/clinics/{CLINIC_ID}/{path}", headers=OWNER)
        ).status_code == 403
        empty = await api.client.get(f"/api/insights/clinics/{uuid4()}/{path}", headers=ADMIN)
        assert empty.status_code == 200
        assert empty.json().get("timezone") is None


async def test_retention_and_weekly_anomalies(api: ApiHarness) -> None:
    for record in synthetic_history(300):
        await api.project(appointment_event(record))
    retention = await api.client.get(f"/api/insights/clinics/{CLINIC_ID}/retention", headers=SERVICE)
    assert retention.status_code == 200
    body = retention.json()
    assert body["activeClients"] + body["lapsedClients"] > 0
    assert set(body) == {"clinicId", "activeClients", "lapsedClients", "lapsedRate", "lapsed"}
    weekly = await api.client.get(f"/api/insights/clinics/{CLINIC_ID}/weekly-anomalies", headers=VET)
    assert weekly.status_code == 200
    report = weekly.json()
    assert len(report["weeks"]) == 26
    assert report["timezone"] == "Europe/Berlin"
    assert all(finding["direction"] in ("up", "down") for finding in report["findings"])
    for path in ("retention", "weekly-anomalies"):
        assert (
            await api.client.get(f"/api/insights/clinics/{CLINIC_ID}/{path}", headers=OTHER_VET)
        ).status_code == 403
        assert (
            await api.client.get(f"/api/insights/clinics/{CLINIC_ID}/{path}", headers=OWNER)
        ).status_code == 403
        empty = await api.client.get(f"/api/insights/clinics/{uuid4()}/{path}", headers=ADMIN)
        assert empty.status_code == 200
        assert empty.json().get("timezone") is None


async def test_model_metadata_before_and_after_training(api: ApiHarness) -> None:
    before = (await api.client.get("/api/insights/model", headers=VET)).json()
    assert before["trained"] is False
    assert before["fallback"] == "clinic_base_rate"
    assert before["globalPrior"] == 0.08
    assert "lead_time_days" in before["features"]
    for record in synthetic_history(400):
        await api.project(appointment_event(record))
    await api.runtime.trainer.train_once()
    after = (await api.client.get("/api/insights/model", headers=ADMIN)).json()
    assert after["trained"] is True
    assert after["rows"] > 200
    assert after["auc"] is not None
    assert after["fallback"] is None
    assert (await api.client.get("/api/insights/model", headers=OWNER)).status_code == 403


async def test_model_metadata_for_demo_callers_hides_platform_numbers(api: ApiHarness) -> None:
    for record in synthetic_history(400):
        await api.project(appointment_event(record))
    await api.runtime.trainer.train_once()
    for headers in (DEMO_VET, DEMO_ADMIN):
        body = (await api.client.get("/api/insights/model", headers=headers)).json()
        assert body["trained"] is True
        assert "lead_time_days" in body["features"]
        assert body["trainedAt"] is None
        assert body["rows"] is None
        assert body["holdoutRows"] is None
        assert body["auc"] is None
        assert body["positiveRate"] is None
        assert body["untrainedReason"] is None
    real = (await api.client.get("/api/insights/model", headers=VET)).json()
    assert real["rows"] > 200


async def test_untrained_reason_is_reported(api: ApiHarness) -> None:
    await api.runtime.trainer.train_once()
    body = (await api.client.get("/api/insights/model", headers=VET)).json()
    assert body["untrainedReason"] == "needs 200 finished appointments"


async def test_extract_from_text_and_pdf(api: ApiHarness) -> None:
    answer = {"records": [{"kind": "weight", "occurredAt": "2026-03-14", "data": {"kg": 32.4}}]}
    api.llm.answers.extend([answer, answer])
    text = "Visit on 14 March 2026. Weight 32.4 kg."
    response = await api.client.post(
        "/api/insights/records/extract",
        headers=VET,
        files={"file": ("notes.txt", text.encode(), "text/plain")},
    )
    assert response.status_code == 200
    assert response.json() == {
        "records": answer["records"],
        "dropped": 0,
        "sourceChars": len(text),
        "truncated": False,
    }
    pdf = minimal_pdf(["Visit on 14 March 2026.", "Weight 32.4 kg."])
    response = await api.client.post(
        "/api/insights/records/extract", headers=VET, files={"file": ("notes.pdf", pdf, "application/pdf")}
    )
    assert response.status_code == 200
    assert response.json()["records"] == answer["records"]


@pytest.mark.parametrize(
    ("filename", "content", "media_type", "status", "code"),
    [
        ("a.pdf", b"hello", "application/pdf", 415, "UNSUPPORTED_MEDIA_TYPE"),
        ("a.doc", b"hello", "application/msword", 415, "UNSUPPORTED_MEDIA_TYPE"),
        ("a.txt", b"x" * (MAX_UPLOAD_BYTES + 1), "text/plain", 413, "PAYLOAD_TOO_LARGE"),
        ("a.txt", b"   \n  ", "text/plain", 422, "NO_TEXT"),
        ("a.txt", b"\xff\xfe\xfa", "text/plain", 422, "UNREADABLE_DOCUMENT"),
    ],
)
async def test_extract_rejects_bad_uploads(
    api: ApiHarness, filename: str, content: bytes, media_type: str, status: int, code: str
) -> None:
    response = await api.client.post(
        "/api/insights/records/extract", headers=VET, files={"file": (filename, content, media_type)}
    )
    assert response.status_code == status
    assert response.json()["code"] == code


async def test_extract_rejects_oversized_and_chunked_uploads_before_parsing(api: ApiHarness) -> None:
    declared = await api.client.post(
        "/api/insights/records/extract",
        headers={
            **VET,
            "content-length": str(MAX_UPLOAD_BYTES * 2),
            "content-type": "multipart/form-data; boundary=x",
        },
        content=b"--x--",
    )
    assert declared.status_code == 413
    assert declared.json()["code"] == "PAYLOAD_TOO_LARGE"

    async def stream() -> AsyncIterator[bytes]:
        yield b"--x--"

    chunked = await api.client.post(
        "/api/insights/records/extract",
        headers={**VET, "content-type": "multipart/form-data; boundary=x"},
        content=stream(),
    )
    assert chunked.status_code == 411
    assert chunked.json()["code"] == "LENGTH_REQUIRED"


async def test_extract_maps_slow_pdfs_to_unreadable(api: ApiHarness) -> None:
    api.runtime.settings.pdf_extract_timeout_seconds = 1.0
    response = await api.client.post(
        "/api/insights/records/extract",
        headers=VET,
        files={"file": ("slow.pdf", slow_pdf(), "application/pdf")},
    )
    assert response.status_code == 422
    assert (
        response.json().items()
        >= {
            "code": "UNREADABLE_DOCUMENT",
            "detail": "The PDF took too long to read",
        }.items()
    )
    health = await api.client.get("/health")
    assert health.status_code == 200


async def test_extract_is_vet_only_and_maps_llm_failures(api: ApiHarness) -> None:
    files = {"file": ("a.txt", b"Weight 3 kg on 2026-01-01", "text/plain")}
    for headers in (OWNER, ADMIN):
        assert (
            await api.client.post("/api/insights/records/extract", headers=headers, files=files)
        ).status_code == 403
    api.llm.error = LlmError("The model took too long to answer")
    response = await api.client.post("/api/insights/records/extract", headers=VET, files=files)
    assert response.status_code == 502
    assert (
        response.json().items()
        >= {
            "code": "UPSTREAM_ERROR",
            "detail": "Couldn't read records from this document. Try again, or add them by hand.",
        }.items()
    )
    missing = await api.client.post("/api/insights/records/extract", headers=VET)
    assert missing.status_code == 400


async def test_a_clinic_without_appointments_has_empty_analytics(api: ApiHarness) -> None:
    clinic = uuid4()
    base = f"/api/insights/clinics/{clinic}"
    forecast = (await api.client.get(f"{base}/forecast", headers=ADMIN)).json()
    assert forecast["clinicName"] is None
    assert {day["count"] for day in forecast["actuals"]} <= {0}
    no_shows = (await api.client.get(f"{base}/no-show-stats", headers=ADMIN)).json()
    assert no_shows["overall"]["finished"] == 0
    retention = (await api.client.get(f"{base}/retention", headers=ADMIN)).json()
    assert retention["activeClients"] == 0
    assert retention["lapsed"] == []
    weekly = (await api.client.get(f"{base}/weekly-anomalies", headers=ADMIN)).json()
    assert weekly["findings"] == []
