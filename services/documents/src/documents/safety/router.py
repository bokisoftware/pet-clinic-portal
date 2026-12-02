from typing import Annotated, Final, Literal

from fastapi import APIRouter, Depends, Request

from documents.dependencies import RuntimeDep
from documents.files.service import MAX_FILE_BYTES
from petportal_service.auth import Principal, require_roles
from petportal_service.errors import ApiError, bad_request, error_responses
from petportal_service.models import CamelModel
from petportal_service.upload_limit import too_large_message

SCAN_PATH: Final = "/internal/scan"


class ScanResponse(CamelModel):
    verdict: Literal["clean"]


router = APIRouter(tags=["internal"], include_in_schema=False)


@router.post(SCAN_PATH, responses=error_responses(400, 401, 413, 422, 503))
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
