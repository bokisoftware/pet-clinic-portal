import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from uuid import UUID

import jsonschema
import pytest
from jsonschema import Draft202012Validator, FormatChecker

from insights.events.builder import build_insight_event, encode_event
from insights.events.payloads import (
    AppointmentData,
    NoShowRiskData,
    RecordCreatedData,
    WeightAnomalyData,
)
from insights.events.types import NO_SHOW_RISK_TYPE, WEIGHT_ANOMALY_TYPE
from petportal_service.envelope import CloudEvent, parse_envelope
from tests.factories import CLINIC_ID, CONTRACTS_DIR, OWNER_USER_ID, VET_USER_ID

pytestmark = pytest.mark.skipif(
    not CONTRACTS_DIR.is_dir(), reason="contracts/events is outside this checkout"
)

SCHEMA_FOR_TYPE = {
    "petportal.record.created.v1": "record.created.v1.schema.json",
    "petportal.record.deleted.v1": "record.deleted.v1.schema.json",
    WEIGHT_ANOMALY_TYPE: "insight.weight_anomaly.v1.schema.json",
    NO_SHOW_RISK_TYPE: "insight.no_show_risk.v1.schema.json",
    "petportal.invoice.issued.v1": "invoice.v1.schema.json",
    "petportal.message.sent.v1": "message.sent.v1.schema.json",
    "petportal.appointment.reminder.v1": "appointment.reminder.v1.schema.json",
    "petportal.campaign.message.v1": "campaign.message.v1.schema.json",
    "petportal.campaign.sent.v1": "campaign.sent.v1.schema.json",
    "petportal.notification.read.v1": "notification.read.v1.schema.json",
}


def schema(name: str) -> dict[str, Any]:
    loaded: dict[str, Any] = json.loads((CONTRACTS_DIR / name).read_text())
    return loaded


def data_schema_for(event_type: str) -> dict[str, Any]:
    if event_type in SCHEMA_FOR_TYPE:
        return schema(SCHEMA_FOR_TYPE[event_type])
    if event_type.startswith("petportal.appointment."):
        return schema("appointment.v1.schema.json")
    if event_type.startswith("petportal.pet."):
        return schema("pet.v1.schema.json")
    return schema(SCHEMA_FOR_TYPE[event_type])


def validate_contract(document: dict[str, Any]) -> None:
    checker = FormatChecker()
    Draft202012Validator(schema("envelope.schema.json"), format_checker=checker).validate(document)
    Draft202012Validator(data_schema_for(document["type"]), format_checker=checker).validate(document["data"])


def examples() -> list[Path]:
    return sorted((CONTRACTS_DIR / "examples").glob("*.json")) if CONTRACTS_DIR.is_dir() else []


@pytest.mark.parametrize("path", examples(), ids=lambda path: path.name)
def test_every_example_parses_as_an_envelope(path: Path) -> None:
    event = parse_envelope(path.read_bytes())
    assert event.specversion == "1.0"
    validate_contract(json.loads(path.read_text()))


def test_inbound_examples_parse_with_payload_models() -> None:
    appointment = parse_envelope((CONTRACTS_DIR / "examples" / "appointment.completed.json").read_bytes())
    data = AppointmentData.model_validate(appointment.data)
    assert data.status == "completed"
    assert data.clinic_timezone == "Europe/Berlin"
    assert data.clinic_name == "North Paws Veterinary Clinic"
    record = parse_envelope((CONTRACTS_DIR / "examples" / "record.created.json").read_bytes())
    assert RecordCreatedData.model_validate(record.data).kind == "visit"


def test_outbound_examples_parse_with_payload_models() -> None:
    risk = parse_envelope((CONTRACTS_DIR / "examples" / "insight.no_show_risk.json").read_bytes())
    assert NoShowRiskData.model_validate(risk.data).probability == 0.41
    anomaly = parse_envelope((CONTRACTS_DIR / "examples" / "insight.weight_anomaly.json").read_bytes())
    assert WeightAnomalyData.model_validate(anomaly.data).delta_pct == 7.1


def test_produced_events_validate_against_the_schemas() -> None:
    now = datetime(2026, 10, 31, 9, 0, tzinfo=UTC)
    pet_id = UUID("0b000000-0000-4000-8000-000000000001")
    anomaly = build_insight_event(
        WEIGHT_ANOMALY_TYPE,
        str(pet_id),
        WeightAnomalyData(
            pet_id=pet_id,
            clinic_id=CLINIC_ID,
            owner_user_id=OWNER_USER_ID,
            latest_kg=34.9,
            expected_kg=32.6,
            delta_pct=7.06,
            measured_at=now,
        ),
        now,
    )
    risk = build_insight_event(
        NO_SHOW_RISK_TYPE,
        "0a000000-0000-4000-8000-000000000001",
        NoShowRiskData(
            appointment_id=UUID("0a000000-0000-4000-8000-000000000001"),
            clinic_id=CLINIC_ID,
            vet_user_id=VET_USER_ID,
            starts_at=now,
            probability=0.41,
        ),
        now,
    )
    for event in (anomaly, risk):
        wire = json.loads(encode_event(event))
        validate_contract(wire)
        assert wire["source"] == "/petportal/insights"
        assert CloudEvent.model_validate(wire) == event


def test_schema_rejects_a_bad_produced_payload() -> None:
    bad = {"appointmentId": "not-a-uuid", "clinicId": str(CLINIC_ID)}
    with pytest.raises(jsonschema.ValidationError):
        Draft202012Validator(
            schema("insight.no_show_risk.v1.schema.json"), format_checker=FormatChecker()
        ).validate(bad)
