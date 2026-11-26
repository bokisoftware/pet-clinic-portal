from collections.abc import Callable

import httpx
import pytest

from insights.records_import.upload_scan import REFUSED, UNCHECKED, check_upload
from petportal_service.errors import ApiError

URL = "http://documents:8000/internal/scan"


def answering(handler: Callable[[httpx.Request], httpx.Response]) -> httpx.MockTransport:
    return httpx.MockTransport(handler)


async def test_no_address_means_no_scan() -> None:
    def never(request: httpx.Request) -> httpx.Response:
        raise AssertionError("no request expected")

    await check_upload("", "Bearer t", b"data", 1.0, answering(never))


async def test_clean_uploads_pass_and_carry_the_callers_token() -> None:
    seen: list[httpx.Request] = []

    def clean(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json={"verdict": "clean"})

    await check_upload(URL, "Bearer t", b"data", 1.0, answering(clean))
    await check_upload(URL, None, b"data", 1.0, answering(clean))
    assert seen[0].headers["authorization"] == "Bearer t"
    assert seen[0].content == b"data"
    assert "authorization" not in seen[1].headers


async def test_refusals_keep_the_scanners_reason() -> None:
    def refusing(request: httpx.Request) -> httpx.Response:
        return httpx.Response(422, json={"detail": "The file was refused: it contains malware"})

    with pytest.raises(ApiError) as refused:
        await check_upload(URL, None, b"data", 1.0, answering(refusing))
    assert (refused.value.status, refused.value.message) == (422, "The file was refused: it contains malware")

    def text_only(request: httpx.Request) -> httpx.Response:
        return httpx.Response(422, text="nope")

    def odd_detail(request: httpx.Request) -> httpx.Response:
        return httpx.Response(422, json={"detail": 7})

    for handler in (text_only, odd_detail):
        with pytest.raises(ApiError) as bare:
            await check_upload(URL, None, b"data", 1.0, answering(handler))
        assert (bare.value.status, bare.value.message) == (422, REFUSED)


async def test_fails_closed_when_the_scanner_is_down_or_errors() -> None:
    def down(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("refused")

    def erroring(request: httpx.Request) -> httpx.Response:
        return httpx.Response(503)

    for handler in (down, erroring):
        with pytest.raises(ApiError) as failed:
            await check_upload(URL, None, b"data", 1.0, answering(handler))
        assert (failed.value.status, failed.value.message) == (503, UNCHECKED)
