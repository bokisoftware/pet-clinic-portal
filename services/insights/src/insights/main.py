import re
from typing import Final

from fastapi import APIRouter, FastAPI

from insights import health
from insights.appointments import router as appointments
from insights.clinics import router as clinics
from insights.config import Settings
from insights.no_show_model import router as no_show_model
from insights.pets import router as pets
from insights.records import router as records
from insights.records.source_text import MAX_UPLOAD_BYTES
from insights.runtime import Runtime, RuntimeOverrides
from petportal_service.app import runtime_lifespan, service_app
from petportal_service.upload_limit import UploadLimit, UploadSizeLimitMiddleware

API_PREFIX: Final = "/api/insights"


def create_app(settings: Settings | None = None, overrides: RuntimeOverrides | None = None) -> FastAPI:
    chosen = settings or Settings()

    app = service_app(
        "insights",
        "Pet Portal insights",
        API_PREFIX,
        runtime_lifespan(lambda: Runtime(chosen, overrides)),
        chosen.log_level,
    )
    app.add_middleware(
        UploadSizeLimitMiddleware,
        limit=UploadLimit(
            pattern=re.escape(f"{API_PREFIX}{records.EXTRACT_PATH}"),
            methods=frozenset({"POST"}),
            max_file_bytes=MAX_UPLOAD_BYTES,
        ),
    )
    api = APIRouter(prefix=API_PREFIX)
    for module in (appointments, pets, clinics, no_show_model, records):
        api.include_router(module.router)
    app.include_router(health.router)
    app.include_router(api)
    return app
