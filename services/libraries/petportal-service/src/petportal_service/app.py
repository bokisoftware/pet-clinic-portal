import asyncio
import contextlib
import json
from collections.abc import Callable, Coroutine, Sequence
from contextlib import AbstractAsyncContextManager
from pathlib import Path
from typing import Any

from fastapi import FastAPI
from fastapi.routing import APIRoute

from petportal_service.errors import install_error_handlers
from petportal_service.logging_setup import configure_logging
from petportal_service.telemetry import start_telemetry

type Lifespan = Callable[[FastAPI], AbstractAsyncContextManager[None]]


def operation_id(route: APIRoute) -> str:
    head, *rest = route.name.split("_")
    return head + "".join(part.capitalize() for part in rest)


UNSENT_SCHEMAS = ("HTTPValidationError", "ValidationError")
VALIDATION_REFERENCE = "#/components/schemas/HTTPValidationError"


def drop_unsent_validation_responses(schema: dict[str, Any]) -> dict[str, Any]:
    for path in schema.get("paths", {}).values():
        for operation in path.values():
            responses = operation.get("responses", {})
            if VALIDATION_REFERENCE in json.dumps(responses.get("422", {})):
                del responses["422"]
    schemas = schema.get("components", {}).get("schemas", {})
    for name in UNSENT_SCHEMAS:
        schemas.pop(name, None)
    return schema


class ContractApp(FastAPI):
    def openapi(self) -> dict[str, Any]:
        if self.openapi_schema is None:
            self.openapi_schema = drop_unsent_validation_responses(super().openapi())
        return self.openapi_schema


def service_app(
    service_name: str, title: str, api_prefix: str, lifespan: Lifespan, log_level: str, version: str = "0.1.0"
) -> FastAPI:
    configure_logging(log_level)
    telemetry = start_telemetry(service_name)
    app = ContractApp(
        title=title,
        version=version,
        lifespan=lifespan,
        openapi_url=f"{api_prefix}/openapi.json",
        docs_url=f"{api_prefix}/docs",
        redoc_url=None,
        generate_unique_id_function=operation_id,
    )
    install_error_handlers(app)
    if telemetry is not None:
        telemetry.attach_log_handler()
        telemetry.instrument_app(app)
    return app


def openapi_document(app: FastAPI, indent: int = 4, sort_keys: bool = False) -> str:
    return json.dumps(app.openapi(), indent=indent, sort_keys=sort_keys) + "\n"


def write_openapi(document: str, argv: Sequence[str]) -> Path:
    target = Path(argv[1]) if len(argv) > 1 else Path("openapi.json")
    target.write_text(document, encoding="utf-8")
    return target


class BackgroundTasks:
    def __init__(self) -> None:
        self.tasks: list[asyncio.Task[None]] = []

    def spawn(self, name: str, coroutine: Coroutine[Any, Any, None]) -> None:
        self.tasks.append(asyncio.create_task(coroutine, name=name))

    async def stop(self) -> None:
        for task in self.tasks:
            task.cancel()
        for task in self.tasks:
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await task
        self.tasks.clear()
