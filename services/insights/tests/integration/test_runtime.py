import asyncio
import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from typing import Any

import httpx
from fastapi import FastAPI
from sqlalchemy.ext.asyncio import AsyncEngine

from insights.application import create_app
from insights.kafka.publisher import RecordingPublisher
from insights.runtime import Runtime, RuntimeOverrides
from petportal_service.kafka_consumer import ConsumerState
from tests.factories import NOW, appointment, appointment_event, bearer
from tests.integration.conftest import settings_for


@dataclass
class FakeMessage:
    value: bytes | None
    topic: str = "petportal.appointments"


@dataclass
class FakeConsumer:
    batches: list[list[FakeMessage]]
    fail_start: bool = False
    fail_after_batches: bool = False
    commits: int = 0
    stopped: bool = False
    started: bool = False

    async def start(self) -> None:
        if self.fail_start:
            raise ConnectionError("broker unreachable")
        self.started = True

    async def getmany(self, timeout_ms: int, max_records: int) -> dict[str, list[FakeMessage]]:
        if self.batches:
            return {"petportal.appointments-0": self.batches.pop(0)}
        if self.fail_after_batches:
            self.fail_after_batches = False
            raise RuntimeError("connection reset")
        await asyncio.sleep(timeout_ms / 1000)
        return {}

    async def commit(self) -> None:
        self.commits += 1

    async def stop(self) -> None:
        self.stopped = True


@dataclass
class ConsumerScript:
    consumers: list[FakeConsumer]
    built: list[FakeConsumer] = field(default_factory=list)

    def __call__(self) -> FakeConsumer:
        consumer = self.consumers.pop(0) if self.consumers else FakeConsumer(batches=[])
        self.built.append(consumer)
        return consumer


@asynccontextmanager
async def running(app: FastAPI) -> AsyncIterator[tuple[httpx.AsyncClient, Runtime]]:
    async with app.router.lifespan_context(app):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://insights.test") as client:
            yield client, app.state.runtime


async def wait_for(condition: Any, timeout: float = 20.0) -> None:
    async with asyncio.timeout(timeout):
        while not condition():
            await asyncio.sleep(0.05)


async def test_consumer_survives_broker_outage_and_processes_messages(
    engine: AsyncEngine, database_url: str
) -> None:
    record = appointment()
    good = json.dumps(appointment_event(record)).encode()
    script = ConsumerScript(
        [
            FakeConsumer(batches=[], fail_start=True),
            FakeConsumer(
                batches=[[FakeMessage(good), FakeMessage(b"{not json"), FakeMessage(None)]],
                fail_after_batches=True,
            ),
            FakeConsumer(batches=[[FakeMessage(good)]]),
        ]
    )
    overrides = RuntimeOverrides(publisher=RecordingPublisher(), clock=lambda: NOW, consumer_factory=script)
    app = create_app(settings_for(database_url, kafka_enabled=True), overrides)
    async with running(app) as (client, runtime):
        await wait_for(lambda: runtime.consumer_status.last_error == "broker unreachable")
        degraded = await client.get("/health")
        assert degraded.status_code == 200
        assert degraded.json()["status"] in ("degraded", "ok")
        await wait_for(lambda: runtime.consumer_status.duplicates == 1)
        assert runtime.consumer_status.processed == 1
        assert runtime.consumer_status.skipped == 2
        await wait_for(lambda: runtime.consumer_status.state == ConsumerState.CONNECTED)
        healthy = (await client.get("/health")).json()
        assert healthy["status"] == "ok"
        assert healthy["kafka"]["processed"] == 1
        risk = await client.get(
            f"/api/insights/appointments/risk?ids={record.appointment_id}", headers=bearer("vet")
        )
        assert len(risk.json()) == 1
    assert all(consumer.stopped for consumer in script.built)
    assert script.built[1].commits == 1
    assert runtime.consumer_status.state == ConsumerState.STOPPED


async def test_unreachable_database_keeps_the_service_up_but_down() -> None:
    settings = settings_for(
        "postgresql+psycopg://pet_portal:pet_portal@127.0.0.1:1/insights", database_connect_timeout_seconds=1
    )
    app = create_app(settings, RuntimeOverrides(publisher=RecordingPublisher()))
    async with running(app) as (client, runtime):
        response = await client.get("/health")
        assert response.status_code == 503
        assert response.json()["status"] == "down"
        assert response.json()["database"] == "down"
        risk = await client.get(
            f"/api/insights/appointments/risk?ids={appointment().appointment_id}", headers=bearer("vet")
        )
        assert risk.status_code == 503
        assert risk.json()["error"]["code"] == "SERVICE_UNAVAILABLE"
        assert await runtime.database_up() is False
