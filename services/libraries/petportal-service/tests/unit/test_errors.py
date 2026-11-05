from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from pydantic import BaseModel

from petportal_service.errors import (
    ApiError,
    ProblemDetails,
    bad_request,
    error_responses,
    forbidden,
    install_error_handlers,
    not_found,
    unauthorized,
)


class Payload(BaseModel):
    count: int


def error_app() -> FastAPI:
    app = FastAPI()
    install_error_handlers(app)

    @app.get("/api-error/{status}")
    async def api_error(status: int) -> None:
        raise ApiError(status, "custom")

    @app.get("/http-error")
    async def http_error() -> None:
        raise HTTPException(status_code=405, detail="nope")

    @app.post("/validated")
    async def validated(payload: Payload) -> Payload:
        return payload

    @app.get("/query")
    async def query(limit: int) -> int:
        return limit

    @app.get("/crash")
    async def crash() -> None:
        raise RuntimeError("boom")

    return app


def test_errors_are_problem_details() -> None:
    client = TestClient(error_app(), raise_server_exceptions=False)
    conflict = client.get("/api-error/409")
    assert conflict.headers["content-type"] == "application/problem+json"
    assert conflict.json() == {
        "type": "about:blank",
        "title": "Conflict",
        "status": 409,
        "detail": "custom",
        "code": "CONFLICT",
    }
    invalid = client.post("/validated", json={"count": "many"})
    assert invalid.json()["errors"] == [
        {"path": "count", "message": "Input should be a valid integer, unable to parse string as an integer"}
    ]
    assert client.get("/api-error/599").json()["title"] == "Error"


def test_errors_share_one_shape() -> None:
    client = TestClient(error_app(), raise_server_exceptions=False)
    assert client.get("/api-error/409").json().items() >= {"code": "CONFLICT", "detail": "custom"}.items()
    assert client.get("/api-error/418").json()["code"] == "ERROR"
    assert (
        client.get("/http-error").json().items() >= {"code": "METHOD_NOT_ALLOWED", "detail": "nope"}.items()
    )
    invalid = client.post("/validated", json={"count": "many"})
    assert invalid.status_code == 400
    assert invalid.json()["detail"].startswith("count: ")
    assert client.get("/query").json()["detail"].startswith("limit: ")
    crash = client.get("/crash")
    assert crash.status_code == 500
    assert crash.json().items() >= {"code": "INTERNAL_ERROR", "detail": "Internal server error"}.items()
    assert client.get("/missing").json()["code"] == "NOT_FOUND"


def test_helpers_build_api_errors() -> None:
    assert (unauthorized().status, forbidden().status, not_found().status) == (401, 403, 404)
    assert bad_request("bad").code == "VALIDATION_ERROR"
    assert error_responses(404)[404] == {"model": ProblemDetails, "description": "Not Found"}


def test_problem_details_schema_has_no_titles_and_no_null_errors() -> None:
    schema = ProblemDetails.model_json_schema(
        mode="serialization", ref_template="#/components/schemas/{model}"
    )
    assert {key: value for key, value in schema.items() if key != "$defs"} == {
        "type": "object",
        "required": ["type", "title", "status", "detail", "code"],
        "properties": {
            "type": {"type": "string"},
            "title": {"type": "string"},
            "status": {"type": "integer"},
            "detail": {"type": "string"},
            "code": {"type": "string"},
            "errors": {"type": "array", "items": {"$ref": "#/components/schemas/FieldError"}},
        },
    }
