from typing import Annotated, Final

from fastapi import APIRouter, Depends, File, Request, UploadFile

from insights.dependencies import RuntimeDep
from insights.records.extraction import ExtractionResult
from insights.records.schemas import ExtractResponse
from insights.records.service import UploadedDocument, extract_from_upload
from insights.records.source_text import MAX_UPLOAD_BYTES
from petportal_service.auth import Principal, require_roles
from petportal_service.errors import error_responses
from petportal_service.upload_limit import size_label


def extract_response(result: ExtractionResult) -> ExtractResponse:
    return ExtractResponse.model_validate(
        {
            "records": result.records,
            "dropped": result.dropped,
            "source_chars": result.source_chars,
            "truncated": result.truncated,
        }
    )


EXTRACT_PATH: Final = "/records/extract"


router = APIRouter(tags=["records"])


def media_type(upload: UploadFile) -> str:
    return (upload.content_type or "").split(";")[0].strip().lower()


@router.post(
    EXTRACT_PATH,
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
    upload = UploadedDocument(
        media_type=media_type(file),
        content=await file.read(MAX_UPLOAD_BYTES + 1),
        authorization=request.headers.get("authorization"),
    )
    return extract_response(await extract_from_upload(runtime, principal, upload))
