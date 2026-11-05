import json
from typing import Any

from starlette.types import Message, Receive, Scope, Send

from petportal_service.upload_limit import (
    UploadLimit,
    UploadSizeLimitMiddleware,
    size_label,
    too_large_message,
)

PATH = "/api/insights/records/extract"


class InnerApp:
    def __init__(self) -> None:
        self.calls = 0
        self.body = b""

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        self.calls += 1
        message = await receive()
        self.body = message.get("body", b"")
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"ok"})


def http_scope(headers: list[tuple[bytes, bytes]], path: str = PATH, method: str = "POST") -> Scope:
    return {"type": "http", "method": method, "path": path, "headers": headers}


def chunks(*parts: bytes) -> Receive:
    queue = [
        {"type": "http.request", "body": part, "more_body": index < len(parts) - 1}
        for index, part in enumerate(parts)
    ]

    async def receive() -> Message:
        return queue.pop(0) if queue else {"type": "http.disconnect"}

    return receive


async def call(scope: Scope, receive: Receive) -> tuple[InnerApp, list[Message]]:
    inner = InnerApp()
    sent: list[Message] = []

    async def send(message: Message) -> None:
        sent.append(message)

    limit = UploadLimit(pattern=PATH, methods=frozenset({"POST"}), max_file_bytes=100, overhead_bytes=0)
    await UploadSizeLimitMiddleware(inner, limit)(scope, receive, send)
    return inner, sent


def status_and_code(sent: list[Message]) -> tuple[int, Any]:
    body = json.loads(sent[1]["body"])
    return sent[0]["status"], body["error"]["code"]


async def test_declared_oversize_is_rejected_before_the_body_is_read() -> None:
    def never_called() -> Receive:
        async def receive() -> Message:
            raise AssertionError("the body must not be read")

        return receive

    inner, sent = await call(http_scope([(b"content-length", b"5000000")]), never_called())
    assert inner.calls == 0
    assert status_and_code(sent) == (413, "PAYLOAD_TOO_LARGE")


async def test_missing_or_bad_length_is_rejected() -> None:
    inner, sent = await call(http_scope([]), chunks(b"x"))
    assert inner.calls == 0
    assert status_and_code(sent) == (411, "LENGTH_REQUIRED")
    inner, sent = await call(http_scope([(b"content-length", b"abc")]), chunks(b"x"))
    assert status_and_code(sent) == (400, "VALIDATION_ERROR")


async def test_body_longer_than_declared_is_rejected() -> None:
    inner, sent = await call(http_scope([(b"content-length", b"10")]), chunks(b"x" * 8, b"x" * 8))
    assert inner.calls == 0
    assert status_and_code(sent) == (413, "PAYLOAD_TOO_LARGE")


async def test_small_body_is_replayed_to_the_app() -> None:
    inner, sent = await call(http_scope([(b"content-length", b"6")]), chunks(b"abc", b"def"))
    assert inner.calls == 1
    assert inner.body == b"abcdef"
    assert sent[0]["status"] == 200


async def test_disconnect_while_reading_stops_quietly() -> None:
    async def receive() -> Message:
        return {"type": "http.disconnect"}

    inner, sent = await call(http_scope([(b"content-length", b"6")]), receive)
    assert inner.calls == 0
    assert sent == []


async def test_other_paths_and_methods_pass_through() -> None:
    for scope in (http_scope([], path="/health"), http_scope([], method="GET")):
        inner, sent = await call(scope, chunks(b""))
        assert inner.calls == 1
        assert sent[0]["status"] == 200


async def test_rejection_names_the_limit() -> None:
    _, sent = await call(http_scope([(b"content-length", b"500")]), chunks(b""))
    assert json.loads(sent[1]["body"])["error"]["message"] == "The file is larger than 100 bytes"


def test_size_labels() -> None:
    assert size_label(5 * 1024 * 1024) == "5 MB"
    assert size_label(512) == "512 bytes"
    assert too_large_message(2 * 1024 * 1024, "logo") == "The logo is larger than 2 MB"
