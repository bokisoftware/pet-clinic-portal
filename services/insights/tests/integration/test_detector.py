import asyncio
import json
from datetime import datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import pytest
import sqlalchemy as sa
from jsonschema import Draft202012Validator, FormatChecker

from insights.db.repository import pet_weights
from insights.db.tables import insight_outbox, processed_events
from insights.events.builder import encode_event
from insights.events.types import INSIGHTS_TOPIC, NO_SHOW_RISK_TYPE, WEIGHT_ANOMALY_TYPE
from insights.services.detector import InsightDetector, no_show_risk_key, weight_anomaly_key
from insights.services.outbox import insight_event_id, retry_delay
from tests.factories import CONTRACTS_DIR, NOW, appointment, appointment_event, weight_event
from tests.integration.conftest import ApiHarness


def schema(name: str) -> dict[str, Any]:
    loaded: dict[str, Any] = json.loads((CONTRACTS_DIR / name).read_text())
    return loaded


def assert_valid(wire: dict[str, Any], data_schema: str) -> None:
    Draft202012Validator(schema("envelope.schema.json"), format_checker=FormatChecker()).validate(wire)
    Draft202012Validator(schema(data_schema), format_checker=FormatChecker()).validate(wire["data"])


def monthly(kilos: list[float], last_at: datetime) -> list[tuple[float, datetime]]:
    return [(kg, last_at - timedelta(days=30 * (len(kilos) - 1 - index))) for index, kg in enumerate(kilos)]


async def project_weights(api: ApiHarness, pet_id: UUID, points: list[tuple[float, datetime]]) -> None:
    for kg, measured_at in points:
        await api.project(weight_event(pet_id, kg, measured_at))


async def outbox_rows(api: ApiHarness) -> list[dict[str, Any]]:
    async with api.runtime.engine.connect() as connection:
        rows = await connection.execute(sa.select(insight_outbox).order_by(insight_outbox.c.created_at))
        return [dict(row) for row in rows.mappings()]


async def newest_record_id(api: ApiHarness, pet_id: UUID) -> UUID:
    async with api.runtime.engine.connect() as connection:
        return (await pet_weights(connection, pet_id))[-1].record_id


async def test_recent_anomalous_weight_is_queued_and_published_once(api: ApiHarness) -> None:
    pet_id = uuid4()
    await project_weights(api, pet_id, monthly([20.0, 20.1, 20.0, 20.2, 23.0], NOW - timedelta(days=2)))
    await api.flush()
    [(topic, event)] = api.publisher.sent
    record_id = await newest_record_id(api, pet_id)
    assert topic == INSIGHTS_TOPIC
    assert event.type == WEIGHT_ANOMALY_TYPE
    assert event.id == insight_event_id(weight_anomaly_key(record_id))
    assert event.subject == str(pet_id)
    assert event.data["latestKg"] == 23.0
    assert_valid(json.loads(encode_event(event)), "insight.weight_anomaly.v1.schema.json")
    [row] = await outbox_rows(api)
    assert row["published_at"] is not None
    assert await api.flush() == 0
    async with api.runtime.engine.begin() as connection:
        assert await api.runtime.detector.check_newest_weight(connection, pet_id) is False
    assert len(api.publisher.sent) == 1


async def test_old_or_normal_weights_are_not_queued(api: ApiHarness) -> None:
    await project_weights(api, uuid4(), monthly([20.0, 20.1, 20.0, 20.2, 23.0], NOW - timedelta(days=45)))
    await project_weights(api, uuid4(), monthly([20.0, 20.1, 20.0, 20.2, 20.3], NOW - timedelta(days=1)))
    await project_weights(api, uuid4(), monthly([20.0, 26.0], NOW - timedelta(days=1)))
    await project_weights(api, uuid4(), [(30.0, NOW + timedelta(days=3))])
    assert await outbox_rows(api) == []
    async with api.runtime.engine.begin() as connection:
        assert await api.runtime.detector.check_newest_weight(connection, uuid4()) is False


async def test_late_history_rechecks_the_newest_weight(api: ApiHarness) -> None:
    pet_id = uuid4()
    points = monthly([20.0, 20.1, 20.0, 20.2, 23.0], NOW - timedelta(days=2))
    await project_weights(api, pet_id, [points[-1], points[0]])
    assert await outbox_rows(api) == []
    await project_weights(api, pet_id, points[1:3])
    [row] = await outbox_rows(api)
    assert row["insight_key"] == weight_anomaly_key(await newest_record_id(api, pet_id))
    await project_weights(api, pet_id, [points[3]])
    assert len(await outbox_rows(api)) == 1


async def test_newest_weight_outside_the_window_is_not_rechecked(api: ApiHarness) -> None:
    pet_id = uuid4()
    points = monthly([20.0, 20.1, 20.0, 23.0], NOW - timedelta(days=40))
    await project_weights(api, pet_id, [points[-1], *points[:-1]])
    assert await outbox_rows(api) == []


async def test_high_risk_appointment_is_claimed_once_by_consumer_and_sweep(api: ApiHarness) -> None:
    api.runtime.registry.base_rates = {appointment().clinic_id: 0.5}
    upcoming = appointment(status="requested")
    await api.project(appointment_event(upcoming))
    confirmed = appointment_event(upcoming, time=upcoming.booked_at + timedelta(hours=1))
    confirmed["type"] = "petportal.appointment.confirmed.v1"
    confirmed["data"]["status"] = "confirmed"
    await api.project(confirmed)
    detector = api.runtime.detector

    async def sweep() -> int:
        async with api.runtime.engine.begin() as connection:
            return await detector.sweep_upcoming(connection)

    assert sum(await asyncio.gather(sweep(), sweep(), sweep())) == 0
    await api.flush()
    [(topic, event)] = api.publisher.sent
    assert topic == INSIGHTS_TOPIC
    assert event.type == NO_SHOW_RISK_TYPE
    assert event.id == insight_event_id(no_show_risk_key(upcoming.appointment_id))
    assert event.data["probability"] == 0.5
    assert_valid(json.loads(encode_event(event)), "insight.no_show_risk.v1.schema.json")


async def test_concurrent_sweeps_and_relays_publish_each_insight_once(api: ApiHarness) -> None:
    for _ in range(3):
        await api.project(appointment_event(appointment()))
    assert await outbox_rows(api) == []
    api.runtime.registry.base_rates = {appointment().clinic_id: 0.5}
    detector = api.runtime.detector

    async def sweep() -> int:
        async with api.runtime.engine.begin() as connection:
            return await detector.sweep_upcoming(connection)

    assert sum(await asyncio.gather(*(sweep() for _ in range(4)))) == 3
    published = await asyncio.gather(api.flush(), api.flush(), api.flush())
    assert sum(published) == 3
    assert await api.flush() == 0
    assert len({event.id for _, event in api.publisher.sent}) == len(api.publisher.sent) == 3


async def test_past_low_risk_and_finished_appointments_are_not_queued(api: ApiHarness) -> None:
    api.runtime.registry.base_rates = {appointment().clinic_id: 0.5}
    await api.project(appointment_event(appointment(starts_at=NOW - timedelta(days=1))))
    await api.project(appointment_event(appointment(status="cancelled")))
    api.runtime.registry.base_rates = {}
    await api.project(appointment_event(appointment()))
    assert await outbox_rows(api) == []


async def test_failed_publish_is_retried_with_backoff_and_never_lost(api: ApiHarness) -> None:
    api.publisher.fail = True
    api.runtime.registry.base_rates = {appointment().clinic_id: 0.6}
    await api.project(appointment_event(appointment()))
    await api.project(appointment_event(appointment()))
    assert await api.flush() == 0
    rows = await outbox_rows(api)
    assert sorted(row["attempts"] for row in rows) == [0, 1]
    [failed] = [row for row in rows if row["attempts"] == 1]
    assert failed["last_error"] == "publishing disabled"
    assert failed["next_attempt_at"] == NOW + retry_delay(1)
    api.publisher.fail = False
    assert await api.flush() == 1
    api.clock.advance(retry_delay(1))
    assert await api.flush() == 1
    assert len({event.id for _, event in api.publisher.sent}) == 2
    assert all(row["published_at"] is not None for row in await outbox_rows(api))
    assert retry_delay(30) == timedelta(seconds=300)


async def test_detection_failure_rolls_back_the_projection_so_replay_retries(
    api: ApiHarness, monkeypatch: pytest.MonkeyPatch
) -> None:
    pet_id = uuid4()
    points = monthly([20.0, 20.1, 20.0, 20.2, 23.0], NOW - timedelta(days=2))
    await project_weights(api, pet_id, points[:-1])
    last = weight_event(pet_id, points[-1][0], points[-1][1])

    async def broken(self: InsightDetector, connection: Any, pet: UUID) -> bool:
        raise RuntimeError("detector bug")

    monkeypatch.setattr(InsightDetector, "check_newest_weight", broken)
    with pytest.raises(RuntimeError):
        await api.project(last)
    async with api.runtime.engine.connect() as connection:
        processed = await connection.execute(
            sa.select(processed_events).where(processed_events.c.event_id == UUID(last["id"]))
        )
        assert processed.first() is None
        assert len(await pet_weights(connection, pet_id)) == 4
    monkeypatch.undo()
    await api.project(last)
    assert len(await outbox_rows(api)) == 1


async def test_training_sweep_queues_upcoming_appointments(api: ApiHarness) -> None:
    upcoming = appointment()
    await api.project(appointment_event(upcoming))
    for _ in range(25):
        await api.project(
            appointment_event(appointment(starts_at=NOW - timedelta(days=10), status="no_show"))
        )
    await api.runtime.trainer.train_once()
    assert api.runtime.registry.model is None
    await api.flush()
    assert [event.subject for _, event in api.publisher.sent] == [str(upcoming.appointment_id)]
