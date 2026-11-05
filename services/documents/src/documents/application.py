from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Final

from fastapi import APIRouter, FastAPI, Request
from fastapi.responses import JSONResponse

from documents.api import routes_files, routes_health, routes_letterhead, routes_pdfs, routes_templates
from documents.pdf.snippets import SnippetRenderError
from documents.runtime import Runtime, RuntimeOverrides
from documents.settings import Settings
from petportal_service.app import service_app
from petportal_service.errors import problem_response
from petportal_service.upload_limit import UploadLimit, UploadSizeLimitMiddleware

API_PREFIX: Final = "/api/documents"
UPLOAD_LIMITS: Final = (
    UploadLimit(
        pattern=routes_files.FILE_UPLOAD_PATH,
        methods=frozenset({"POST"}),
        max_file_bytes=routes_files.MAX_FILE_BYTES,
    ),
    UploadLimit(
        pattern=routes_letterhead.LOGO_UPLOAD_PATH,
        methods=frozenset({"PUT"}),
        max_file_bytes=routes_letterhead.MAX_LOGO_BYTES,
    ),
)


async def handle_snippet_render_error(_: Request, error: Exception) -> JSONResponse:
    return problem_response(422, "UNPROCESSABLE", str(error))


def create_app(settings: Settings | None = None, overrides: RuntimeOverrides | None = None) -> FastAPI:
    chosen = settings or Settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        runtime = Runtime(chosen, overrides)
        app.state.runtime = runtime
        await runtime.start()
        try:
            yield
        finally:
            await runtime.stop()

    app = service_app("documents", "Pet Portal documents", API_PREFIX, lifespan, chosen.log_level)
    app.add_exception_handler(SnippetRenderError, handle_snippet_render_error)
    for limit in UPLOAD_LIMITS:
        app.add_middleware(UploadSizeLimitMiddleware, limit=limit)
    api = APIRouter(prefix=API_PREFIX)
    for module in (routes_files, routes_letterhead, routes_templates, routes_pdfs):
        api.include_router(module.router)
    app.include_router(routes_health.router)
    app.include_router(api)
    return app
