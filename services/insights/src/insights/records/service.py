import hashlib
import logging
from dataclasses import dataclass
from typing import Final

from insights.llm.client import LlmError
from insights.records import extraction
from insights.records.extraction import ExtractionResult
from insights.records.source_text import (
    MAX_UPLOAD_BYTES,
    PDF_CONTENT_TYPE,
    TEXT_CONTENT_TYPE,
    UnreadableDocumentError,
    is_pdf,
    normalise_whitespace,
    pdf_text_isolated,
    plain_text,
)
from insights.records.upload_scan import check_upload
from insights.runtime import Runtime
from petportal_service.auth import Principal, refuse_demo_upload
from petportal_service.errors import ApiError
from petportal_service.upload_limit import too_large_message

DEMO_SAMPLE_SHA256: Final = "729bea0419b456bb5acd801927d6b48a3e116ee44bd8d63b757ca2b7c47be109"


EXTRACT_FAILED: Final = "Couldn't read records from this document. Try again, or add them by hand."


logger = logging.getLogger(__name__)


@dataclass(frozen=True, slots=True)
class UploadedDocument:
    media_type: str
    content: bytes
    authorization: str | None


async def document_text(kind: str, content: bytes, pdf_timeout_seconds: float) -> str:
    if kind == PDF_CONTENT_TYPE:
        if not is_pdf(content):
            raise ApiError(415, "The file is not a PDF")
        return await pdf_text_isolated(content, pdf_timeout_seconds)
    return plain_text(content)


async def extract_from_upload(
    runtime: Runtime, principal: Principal, upload: UploadedDocument
) -> ExtractionResult:
    if upload.media_type not in (PDF_CONTENT_TYPE, TEXT_CONTENT_TYPE):
        raise ApiError(415, "Upload a PDF or a plain text file")
    if len(upload.content) > MAX_UPLOAD_BYTES:
        raise ApiError(413, too_large_message(MAX_UPLOAD_BYTES))
    if hashlib.sha256(upload.content).hexdigest() != DEMO_SAMPLE_SHA256:
        refuse_demo_upload(principal)
    settings = runtime.settings
    await check_upload(
        settings.upload_scan_url, upload.authorization, upload.content, settings.upload_scan_timeout_seconds
    )
    try:
        text = normalise_whitespace(
            await document_text(upload.media_type, upload.content, settings.pdf_extract_timeout_seconds)
        )
    except UnreadableDocumentError as error:
        raise ApiError(422, str(error), code="UNREADABLE_DOCUMENT") from error
    if not text:
        raise ApiError(422, "The document contains no text", code="NO_TEXT")
    try:
        return await extraction.extract_records(runtime.llm, text)
    except LlmError as error:
        logger.warning("records extraction failed", extra={"error": str(error)})
        raise ApiError(502, EXTRACT_FAILED) from error
