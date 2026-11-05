import asyncio
import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

from petportal_service.app import BackgroundTasks, openapi_document, service_app, write_openapi
from petportal_service.errors import PROBLEM_JSON, ApiError, error_responses
from petportal_service.telemetry_testing import InMemoryTelemetry


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    yield


def sample_app() -> FastAPI:
    app = service_app("sample", "Sample service", "/api/sample", lifespan, "WARNING")

    @app.get("/api/sample/items/{item_id}")
    async def item(item_id: int) -> dict[str, int]:
        if item_id == 0:
            raise ApiError(404, "No item")
        return {"id": item_id}

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


def test_service_app_serves_docs_under_the_prefix_and_shares_errors() -> None:
    client = TestClient(sample_app())
    assert client.get("/api/sample/openapi.json").json()["info"]["title"] == "Sample service"
    assert (
        client.get("/api/sample/items/0").json().items() >= {"code": "NOT_FOUND", "detail": "No item"}.items()
    )


def test_service_app_traces_requests_but_not_health(otel: InMemoryTelemetry) -> None:
    client = TestClient(sample_app())
    assert client.get("/api/sample/items/7").json() == {"id": 7}
    assert client.get("/health").status_code == 200
    names = [span.name for span in otel.finished_spans()]
    assert "GET /api/sample/items/{item_id}" in names
    assert not any("/health" in name for name in names)


def test_operations_are_named_after_their_function_in_camel_case() -> None:
    operations = sample_app().openapi()["paths"]
    assert operations["/api/sample/items/{item_id}"]["get"]["operationId"] == "item"

    app = service_app("sample", "Sample service", "/api/sample", lifespan, "WARNING")

    @app.get("/api/sample/pets/{pet_id}/weight-trend")
    async def get_pet_weight_trend(pet_id: int) -> dict[str, int]:
        return {"id": pet_id}

    assert app.openapi()["paths"]["/api/sample/pets/{pet_id}/weight-trend"]["get"]["operationId"] == (
        "getPetWeightTrend"
    )


def test_openapi_document_is_written(tmp_path: Path) -> None:
    app = sample_app()
    document = openapi_document(app, indent=2, sort_keys=True)
    target = write_openapi(document, ["export", str(tmp_path / "openapi.json")])
    assert target.read_text(encoding="utf-8") == document
    assert json.loads(document) == json.loads(openapi_document(app))


async def test_background_tasks_stop_cancels_everything() -> None:
    tasks = BackgroundTasks()
    started = asyncio.Event()

    async def forever() -> None:
        started.set()
        await asyncio.Event().wait()

    async def failing() -> None:
        raise RuntimeError("boom")

    tasks.spawn("forever", forever())
    tasks.spawn("failing", failing())
    await started.wait()
    await tasks.stop()
    assert tasks.tasks == []


def test_the_document_promises_problem_json_errors_and_no_validation_body_it_never_sends() -> None:
    app = service_app("sample", "Sample service", "/api/sample", lifespan, "WARNING")

    @app.get("/api/sample/items/{item_id}", responses=error_responses(404))
    async def item(item_id: int) -> dict[str, int]:
        return {"id": item_id}

    document = app.openapi()
    responses = document["paths"]["/api/sample/items/{item_id}"]["get"]["responses"]
    assert "422" not in responses
    assert list(responses["404"]["content"]) == [PROBLEM_JSON]
    assert responses["404"]["content"][PROBLEM_JSON]["schema"] == {
        "$ref": "#/components/schemas/ProblemDetails"
    }
    assert "HTTPValidationError" not in document["components"]["schemas"]
    assert "ValidationError" not in document["components"]["schemas"]
