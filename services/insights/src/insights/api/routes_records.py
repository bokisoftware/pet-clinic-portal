import hashlib
import logging
from typing import Annotated, Final

from fastapi import APIRouter, Depends, File, Request, UploadFile

from insights.api.dependencies import RuntimeDep
from insights.api.schemas import ExtractResponse
from insights.llm.client import LlmError
from insights.records_import import extraction
from insights.records_import.source_text import (
    MAX_UPLOAD_BYTES,
    PDF_CONTENT_TYPE,
    TEXT_CONTENT_TYPE,
    UnreadableDocumentError,
    is_pdf,
    normalise_whitespace,
    pdf_text_isolated,
    plain_text,
)
from insights.records_import.upload_scan import check_upload
from petportal_service.auth import Principal, refuse_demo_upload, require_roles
from petportal_service.errors import ApiError, error_responses
from petportal_service.upload_limit import size_label, too_large_message

EXTRACT_PATH: Final = "/records/extract"
DEMO_SAMPLE_SHA256: Final = "729bea0419b456bb5acd801927d6b48a3e116ee44bd8d63b757ca2b7c47be109"
EXTRACT_FAILED: Final = "Couldn't read records from this document. Try again, or add them by hand."

logger = logging.getLogger(__name__)

router = APIRouter(tags=["records"])


def media_type(upload: UploadFile) -> str:
    return (upload.content_type or "").split(";")[0].strip().lower()


async def document_text(kind: str, content: bytes, pdf_timeout_seconds: float) -> str:
    if kind == PDF_CONTENT_TYPE:
        if not is_pdf(content):
            raise ApiError(415, "The file is not a PDF")
        return await pdf_text_isolated(content, pdf_timeout_seconds)
    return plain_text(content)


@router.post(
    EXTRACT_PATH,
    response_model=ExtractResponse,
    response_model_exclude_none=True,
    summary="Turn a PDF or text document into candidate records for the vet to confirm",
    responses=error_responses(400, 401, 403, 411, 413, 415, 422, 502, 503),
)
async def extract_records(
    request: Request,
    file: Annotated[
        UploadFile, File(description=f"application/pdf or text/plain, at most {size_label(MAX_UPLOAD_BYTES)}")
    ],
    principal: Annotated[Principal, Depends(require_roles("vet"))],
    runtime: RuntimeDep,
) -> ExtractResponse:
    kind = media_type(file)
    if kind not in (PDF_CONTENT_TYPE, TEXT_CONTENT_TYPE):
        raise ApiError(415, "Upload a PDF or a plain text file")
    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise ApiError(413, too_large_message(MAX_UPLOAD_BYTES))
    if hashlib.sha256(content).hexdigest() != DEMO_SAMPLE_SHA256:
        refuse_demo_upload(principal)
    await check_upload(
        runtime.settings.upload_scan_url,
        request.headers.get("authorization"),
        content,
        runtime.settings.upload_scan_timeout_seconds,
    )
    try:
        text = normalise_whitespace(
            await document_text(kind, content, runtime.settings.pdf_extract_timeout_seconds)
        )
    except UnreadableDocumentError as error:
        raise ApiError(422, str(error), code="UNREADABLE_DOCUMENT") from error
    if not text:
        raise ApiError(422, "The document contains no text", code="NO_TEXT")
    try:
        result = await extraction.extract_records(runtime.llm, text)
    except LlmError as error:
        logger.warning("records extraction failed", extra={"error": str(error)})
        raise ApiError(502, EXTRACT_FAILED) from error
    return ExtractResponse.model_validate(
        {
            "records": result.records,
            "dropped": result.dropped,
            "source_chars": result.source_chars,
            "truncated": result.truncated,
        }
    )
