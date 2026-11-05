from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from pydantic import BaseModel

from petportal_service.errors import (
    ApiError,
    ErrorBody,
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


def test_errors_share_one_shape() -> None:
    client = TestClient(error_app(), raise_server_exceptions=False)
    assert client.get("/api-error/409").json() == {"error": {"code": "CONFLICT", "message": "custom"}}
    assert client.get("/api-error/418").json()["error"]["code"] == "ERROR"
    assert client.get("/http-error").json() == {"error": {"code": "METHOD_NOT_ALLOWED", "message": "nope"}}
    invalid = client.post("/validated", json={"count": "many"})
    assert invalid.status_code == 400
    assert invalid.json()["error"]["message"].startswith("count: ")
    assert client.get("/query").json()["error"]["message"].startswith("limit: ")
    crash = client.get("/crash")
    assert crash.status_code == 500
    assert crash.json() == {"error": {"code": "INTERNAL_ERROR", "message": "Internal server error"}}
    assert client.get("/missing").json()["error"]["code"] == "NOT_FOUND"


def test_helpers_build_api_errors() -> None:
    assert (unauthorized().status, forbidden().status, not_found().status) == (401, 403, 404)
    assert bad_request("bad").code == "VALIDATION_ERROR"
    assert error_responses(404)[404] == {"model": ErrorBody, "description": "NOT_FOUND"}
