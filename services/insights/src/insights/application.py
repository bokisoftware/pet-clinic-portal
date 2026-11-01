import re
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Final

from fastapi import APIRouter, FastAPI

from insights.api import (
    routes_appointments,
    routes_clinics,
    routes_health,
    routes_model,
    routes_pets,
    routes_records,
)
from insights.api.errors import install_error_handlers
from insights.api.upload_limit import UploadLimit, UploadSizeLimitMiddleware
from insights.logging_setup import configure_logging
from insights.records_import.source_text import MAX_UPLOAD_BYTES
from insights.runtime import Runtime, RuntimeOverrides
from insights.settings import Settings

API_PREFIX: Final = "/api/insights"


def create_app(settings: Settings | None = None, overrides: RuntimeOverrides | None = None) -> FastAPI:
    chosen = settings or Settings()
    configure_logging(chosen.log_level)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        runtime = Runtime(chosen, overrides)
        app.state.runtime = runtime
        await runtime.start()
        try:
            yield
        finally:
            await runtime.stop()

    app = FastAPI(
        title="Pet Portal insights",
        version="0.1.0",
        lifespan=lifespan,
        openapi_url=f"{API_PREFIX}/openapi.json",
        docs_url=f"{API_PREFIX}/docs",
        redoc_url=None,
    )
    install_error_handlers(app)
    app.add_middleware(
        UploadSizeLimitMiddleware,
        limit=UploadLimit(
            pattern=re.escape(f"{API_PREFIX}{routes_records.EXTRACT_PATH}"),
            methods=frozenset({"POST"}),
            max_file_bytes=MAX_UPLOAD_BYTES,
        ),
    )
    api = APIRouter(prefix=API_PREFIX)
    for module in (routes_appointments, routes_pets, routes_clinics, routes_model, routes_records):
        api.include_router(module.router)
    app.include_router(routes_health.router)
    app.include_router(api)
    return app
