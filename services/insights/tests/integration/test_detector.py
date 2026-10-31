import json
from datetime import timedelta
from typing import Any
from uuid import uuid4

from jsonschema import Draft202012Validator, FormatChecker

from insights.events.builder import encode_event
from insights.events.types import INSIGHTS_TOPIC, NO_SHOW_RISK_TYPE, WEIGHT_ANOMALY_TYPE
from insights.services.model_registry import ModelRegistry
from tests.factories import CONTRACTS_DIR, NOW, appointment, appointment_event, weight_event
from tests.integration.conftest import ApiHarness


def schema(name: str) -> dict[str, Any]:
    loaded: dict[str, Any] = json.loads((CONTRACTS_DIR / name).read_text())
    return loaded


def assert_valid(wire: dict[str, Any], data_schema: str) -> None:
    Draft202012Validator(schema("envelope.schema.json"), format_checker=FormatChecker()).validate(wire)
    Draft202012Validator(schema(data_schema), format_checker=FormatChecker()).validate(wire["data"])


async def project_weights(api: ApiHarness, pet_id: Any, kilos: list[float], last_at: Any) -> None:
    for offset, kg in enumerate(kilos):
        await api.project(weight_event(pet_id, kg, last_at - timedelta(days=30 * (len(kilos) - 1 - offset))))


async def test_recent_anomalous_weight_publishes_once(api: ApiHarness) -> None:
    pet_id = uuid4()
    await project_weights(api, pet_id, [20.0, 20.1, 20.0, 20.2, 23.0], NOW - timedelta(days=2))
    [(topic, event)] = api.publisher.sent
    assert topic == INSIGHTS_TOPIC
    assert event.type == WEIGHT_ANOMALY_TYPE
    assert event.subject == str(pet_id)
    assert event.data["latestKg"] == 23.0
    assert event.data["deltaPct"] > 7
    assert_valid(json.loads(encode_event(event)), "insight.weight_anomaly.v1.schema.json")
    record_id = await latest_record_id(api, pet_id)
    assert await api.runtime.detector.check_weight(record_id) is False
    assert len(api.publisher.sent) == 1


async def latest_record_id(api: ApiHarness, pet_id: Any) -> Any:
    from insights.db.repository import pet_weights

    async with api.runtime.engine.connect() as connection:
        return (await pet_weights(connection, pet_id))[-1].record_id


async def test_old_or_normal_weights_do_not_publish(api: ApiHarness) -> None:
    await project_weights(api, uuid4(), [20.0, 20.1, 20.0, 20.2, 23.0], NOW - timedelta(days=45))
    await project_weights(api, uuid4(), [20.0, 20.1, 20.0, 20.2, 20.3], NOW - timedelta(days=1))
    await project_weights(api, uuid4(), [20.0, 26.0], NOW - timedelta(days=1))
    assert api.publisher.sent == []
    assert await api.runtime.detector.check_weight(uuid4()) is False


async def test_high_risk_upcoming_appointment_publishes_once(api: ApiHarness) -> None:
    api.runtime.registry.base_rates = {appointment().clinic_id: 0.5}
    upcoming = appointment(status="requested")
    await api.project(appointment_event(upcoming))
    confirmed = appointment_event(upcoming, time=upcoming.booked_at + timedelta(hours=1))
    confirmed["type"] = "petportal.appointment.confirmed.v1"
    confirmed["data"]["status"] = "confirmed"
    await api.project(confirmed)
    [(topic, event)] = api.publisher.sent
    assert topic == INSIGHTS_TOPIC
    assert event.type == NO_SHOW_RISK_TYPE
    assert event.data["probability"] == 0.5
    assert_valid(json.loads(encode_event(event)), "insight.no_show_risk.v1.schema.json")
    assert await api.runtime.detector.sweep_upcoming() == 0


async def test_past_low_risk_and_finished_appointments_do_not_publish(api: ApiHarness) -> None:
    api.runtime.registry.base_rates = {appointment().clinic_id: 0.5}
    await api.project(appointment_event(appointment(starts_at=NOW - timedelta(days=1))))
    await api.project(appointment_event(appointment(status="cancelled")))
    api.runtime.registry.base_rates = {}
    await api.project(appointment_event(appointment()))
    assert api.publisher.sent == []


async def test_failed_publish_is_retried_by_the_sweep(api: ApiHarness) -> None:
    api.publisher.fail = True
    api.runtime.registry.base_rates = {appointment().clinic_id: 0.6}
    await api.project(appointment_event(appointment()))
    assert api.publisher.sent == []
    api.publisher.fail = False
    assert await api.runtime.detector.sweep_upcoming() == 1
    assert await api.runtime.detector.sweep_upcoming() == 0


async def test_training_sweeps_upcoming_appointments(api: ApiHarness) -> None:
    api.runtime.registry = ModelRegistry()
    upcoming = appointment()
    await api.project(appointment_event(upcoming))
    for _ in range(25):
        await api.project(
            appointment_event(appointment(starts_at=NOW - timedelta(days=10), status="no_show"))
        )
    await api.runtime.trainer.train_once()
    assert api.runtime.registry.model is None
    assert [event.subject for _, event in api.publisher.sent] == [str(upcoming.appointment_id)]
