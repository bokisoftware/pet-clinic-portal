import logging
from typing import Final

import httpx

from petportal_service.errors import ApiError

UNCHECKED: Final = "The file could not be checked right now. Try again in a minute"


REFUSED: Final = "The file was refused"


UNPROCESSABLE: Final = 422


logger = logging.getLogger(__name__)


def refusal_of(response: httpx.Response) -> str:
    try:
        detail = response.json().get("detail")
    except (ValueError, AttributeError):
        return REFUSED
    return detail if isinstance(detail, str) else REFUSED


async def check_upload(
    url: str,
    authorization: str | None,
    data: bytes,
    timeout_seconds: float,
    transport: httpx.AsyncBaseTransport | None = None,
) -> None:
    if not url:
        return
    headers = {"content-type": "application/octet-stream"}
    if authorization:
        headers["authorization"] = authorization
    try:
        async with httpx.AsyncClient(timeout=timeout_seconds, transport=transport) as client:
            response = await client.post(url, headers=headers, content=data)
    except httpx.HTTPError as error:
        logger.error("upload scan unavailable", extra={"error": str(error)})
        raise ApiError(503, UNCHECKED) from error
    if response.is_success:
        return
    if response.status_code == UNPROCESSABLE:
        raise ApiError(UNPROCESSABLE, refusal_of(response))
    logger.error("upload scan failed", extra={"status": response.status_code})
    raise ApiError(503, UNCHECKED)
