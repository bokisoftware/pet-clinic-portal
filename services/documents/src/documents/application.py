from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Final

from fastapi import APIRouter, FastAPI

from documents.api import routes_files, routes_health, routes_letterhead, routes_pdfs, routes_templates
from documents.api.errors import install_error_handlers
from documents.api.upload_limit import MULTIPART_OVERHEAD_BYTES, UploadSizeLimitMiddleware
from documents.logging_setup import configure_logging
from documents.runtime import Runtime, RuntimeOverrides
from documents.settings import Settings

API_PREFIX: Final = "/api/documents"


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
        title="Pet Portal documents",
        version="0.1.0",
        lifespan=lifespan,
        openapi_url=f"{API_PREFIX}/openapi.json",
        docs_url=f"{API_PREFIX}/docs",
        redoc_url=None,
    )
    install_error_handlers(app)
    app.add_middleware(
        UploadSizeLimitMiddleware,
        pattern=routes_files.FILE_UPLOAD_PATH,
        methods=frozenset({"POST"}),
        limits=(routes_files.MAX_FILE_BYTES + MULTIPART_OVERHEAD_BYTES, "25 MB"),
    )
    app.add_middleware(
        UploadSizeLimitMiddleware,
        pattern=routes_letterhead.LOGO_UPLOAD_PATH,
        methods=frozenset({"PUT"}),
        limits=(routes_letterhead.MAX_LOGO_BYTES + MULTIPART_OVERHEAD_BYTES, "2 MB"),
    )
    api = APIRouter(prefix=API_PREFIX)
    for module in (routes_files, routes_letterhead, routes_templates, routes_pdfs):
        api.include_router(module.router)
    app.include_router(routes_health.router)
    app.include_router(api)
    return app
