import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated, Any, cast

from fastapi import Depends, FastAPI, Request
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine

from petportal_service.app import runtime_lifespan, service_app
from petportal_service.dependencies import DatabaseRuntime, connection_dependency
from petportal_service.health import ServiceHealth, health_router, service_health
from petportal_service.kafka_consumer import ConsumerState, ConsumerStatus


class FakeEngine:
    @asynccontextmanager
    async def begin(self) -> AsyncIterator[str]:
        yield "connection"


class FakeRuntime:
    def __init__(self, ready: bool) -> None:
        self.engine = cast(AsyncEngine, cast(Any, FakeEngine()))
        self.database_ready = asyncio.Event()
        if ready:
            self.database_ready.set()
        self.events: list[str] = []
        self.database_up = True
        self.consumer = ConsumerStatus(state=ConsumerState.CONNECTED)

    async def start(self) -> None:
        self.events.append("start")

    async def stop(self) -> None:
        self.events.append("stop")


def runtime_of(request: Request) -> DatabaseRuntime:
    runtime: FakeRuntime = request.app.state.runtime
    return runtime


def sample_app(runtime: FakeRuntime) -> FastAPI:
    app = service_app("sample", "Sample", "/api/sample", runtime_lifespan(lambda: runtime), "WARNING")

    async def report(request: Request) -> ServiceHealth:
        current: FakeRuntime = request.app.state.runtime
        return service_health(current.database_up, current.consumer)

    app.include_router(health_router("sample", report, ServiceHealth))
    connection = connection_dependency(runtime_of, "sample")

    @app.get("/api/sample/connection")
    async def which(connected: Annotated[AsyncConnection, Depends(connection)]) -> dict[str, str]:
        return {"connection": str(connected)}

    return app


def test_service_health_is_down_without_a_database_and_degraded_while_kafka_reconnects() -> None:
    connected = ConsumerStatus(state=ConsumerState.CONNECTED)
    reconnecting = ConsumerStatus(state=ConsumerState.RECONNECTING, last_error="broker gone")

    assert service_health(True, connected).status == "ok"
    assert service_health(True, ConsumerStatus(state=ConsumerState.DISABLED)).status == "ok"
    assert service_health(True, reconnecting).status == "degraded"
    assert service_health(True, reconnecting).kafka.last_error == "broker gone"
    assert service_health(False, connected).model_dump(by_alias=True)["database"] == "down"


def test_the_health_routes_answer_200_and_503_and_the_lifespan_starts_and_stops_the_runtime() -> None:
    runtime = FakeRuntime(ready=True)
    with TestClient(sample_app(runtime)) as client:
        assert client.get("/health").status_code == 200
        assert client.get("/api/sample/health").json()["kafka"]["state"] == "connected"
        runtime.database_up = False
        assert client.get("/health").status_code == 503
    assert runtime.events == ["start", "stop"]


def test_a_request_gets_a_transaction_once_the_database_is_ready() -> None:
    with TestClient(sample_app(FakeRuntime(ready=True))) as client:
        assert client.get("/api/sample/connection").json() == {"connection": "connection"}
    with TestClient(sample_app(FakeRuntime(ready=False))) as client:
        waiting = client.get("/api/sample/connection")
        assert waiting.status_code == 503
        assert waiting.json()["detail"] == "The sample database is not ready yet"
