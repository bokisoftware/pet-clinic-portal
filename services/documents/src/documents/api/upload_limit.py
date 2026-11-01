import json
import re
from typing import Final

from starlette.types import ASGIApp, Message, Receive, Scope, Send

MULTIPART_OVERHEAD_BYTES: Final = 64 * 1024


async def send_error(send: Send, status: int, code: str, message: str) -> None:
    body = json.dumps({"error": {"code": code, "message": message}}).encode()
    await send(
        {
            "type": "http.response.start",
            "status": status,
            "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())],
        }
    )
    await send({"type": "http.response.body", "body": body})


def declared_length(scope: Scope) -> int | None:
    for name, value in scope["headers"]:
        if name == b"content-length":
            try:
                return int(value)
            except ValueError:
                return -1
    return None


class UploadSizeLimitMiddleware:
    def __init__(self, app: ASGIApp, pattern: str, methods: frozenset[str], limits: tuple[int, str]) -> None:
        self.app = app
        self.pattern = re.compile(pattern)
        self.methods = methods
        self.max_body_bytes, self.limit_label = limits

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if (
            scope["type"] != "http"
            or scope["method"] not in self.methods
            or not self.pattern.fullmatch(scope["path"])
        ):
            await self.app(scope, receive, send)
            return
        length = declared_length(scope)
        if length is None:
            await send_error(send, 411, "LENGTH_REQUIRED", "Send the upload with a Content-Length header")
            return
        if length < 0:
            await send_error(send, 400, "VALIDATION_ERROR", "Content-Length is not a number")
            return
        if length > self.max_body_bytes:
            await send_error(send, 413, "PAYLOAD_TOO_LARGE", f"The file is larger than {self.limit_label}")
            return
        chunks: list[bytes] = []
        received = 0
        more_body = True
        while more_body:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            received += len(chunk)
            if received > min(length, self.max_body_bytes):
                await send_error(
                    send, 413, "PAYLOAD_TOO_LARGE", f"The file is larger than {self.limit_label}"
                )
                return
            chunks.append(chunk)
            more_body = message.get("more_body", False)
        await self.app(scope, replay(b"".join(chunks), receive), send)


def replay(body: bytes, receive: Receive) -> Receive:
    delivered = False

    async def replayed() -> Message:
        nonlocal delivered
        if delivered:
            return await receive()
        delivered = True
        return {"type": "http.request", "body": body, "more_body": False}

    return replayed
