from typing import Final

from fastapi import APIRouter, FastAPI, Request
from fastapi.responses import JSONResponse

from documents import health
from documents.config import Settings
from documents.files import router as files
from documents.files.service import MAX_FILE_BYTES
from documents.letterheads import router as letterheads
from documents.letterheads.service import MAX_LOGO_BYTES
from documents.pdfs import router as pdfs
from documents.pdfs.snippets import SnippetRenderError
from documents.runtime import Runtime, RuntimeOverrides
from documents.safety import router as safety
from documents.templates import router as templates
from petportal_service.app import runtime_lifespan, service_app
from petportal_service.errors import problem_response
from petportal_service.upload_limit import UploadLimit, UploadSizeLimitMiddleware

API_PREFIX: Final = "/api/documents"


UPLOAD_LIMITS: Final = (
    UploadLimit(
        pattern=files.FILE_UPLOAD_PATH,
        methods=frozenset({"POST"}),
        max_file_bytes=MAX_FILE_BYTES,
    ),
    UploadLimit(
        pattern=letterheads.LOGO_UPLOAD_PATH,
        methods=frozenset({"PUT"}),
        max_file_bytes=MAX_LOGO_BYTES,
    ),
)


async def handle_snippet_render_error(_: Request, error: Exception) -> JSONResponse:
    return problem_response(422, "UNPROCESSABLE", str(error))


def create_app(settings: Settings | None = None, overrides: RuntimeOverrides | None = None) -> FastAPI:
    chosen = settings or Settings()

    app = service_app(
        "documents",
        "Pet Portal documents",
        API_PREFIX,
        runtime_lifespan(lambda: Runtime(chosen, overrides)),
        chosen.log_level,
    )
    app.add_exception_handler(SnippetRenderError, handle_snippet_render_error)
    for limit in UPLOAD_LIMITS:
        app.add_middleware(UploadSizeLimitMiddleware, limit=limit)
    api = APIRouter(prefix=API_PREFIX)
    for module in (files, letterheads, templates, pdfs):
        api.include_router(module.router)
    app.include_router(health.router)
    app.include_router(safety.router)
    app.include_router(api)
    return app
