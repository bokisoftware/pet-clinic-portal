from typing import Annotated, Final

from fastapi import APIRouter, Depends, Request

from documents.api.dependencies import RuntimeDep
from documents.api.schemas import ScanResponse
from documents.files.storage import MAX_FILE_BYTES
from petportal_service.auth import Principal, require_roles
from petportal_service.errors import ApiError, bad_request, error_responses
from petportal_service.upload_limit import too_large_message

SCAN_PATH: Final = "/internal/scan"

router = APIRouter(tags=["internal"], include_in_schema=False)


@router.post(SCAN_PATH, response_model=ScanResponse, responses=error_responses(400, 401, 413, 422, 503))
async def scan_upload(
    request: Request,
    _: Annotated[Principal, Depends(require_roles("owner", "vet", "admin"))],
    runtime: RuntimeDep,
) -> ScanResponse:
    data = await request.body()
    if not data:
        raise bad_request("file: the file is empty")
    if len(data) > MAX_FILE_BYTES:
        raise ApiError(413, too_large_message(MAX_FILE_BYTES))
    await runtime.safety.check(data)
    return ScanResponse(verdict="clean")
