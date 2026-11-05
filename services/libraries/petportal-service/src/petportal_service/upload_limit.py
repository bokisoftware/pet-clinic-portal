import re
from dataclasses import dataclass, field
from typing import Final

from starlette.types import ASGIApp, Message, Receive, Scope, Send

from petportal_service.errors import PROBLEM_JSON, problem

MULTIPART_OVERHEAD_BYTES: Final = 64 * 1024
BYTES_PER_MB: Final = 1024 * 1024


def size_label(size_bytes: int) -> str:
    if size_bytes >= BYTES_PER_MB:
        return f"{size_bytes // BYTES_PER_MB} MB"
    return f"{size_bytes} bytes"


def too_large_message(max_file_bytes: int, what: str = "file") -> str:
    return f"The {what} is larger than {size_label(max_file_bytes)}"


@dataclass(frozen=True, slots=True)
class UploadLimit:
    pattern: str
    methods: frozenset[str]
    max_file_bytes: int
    overhead_bytes: int = MULTIPART_OVERHEAD_BYTES
    compiled: re.Pattern[str] = field(init=False, repr=False, compare=False)

    def __post_init__(self) -> None:
        object.__setattr__(self, "compiled", re.compile(self.pattern))

    @property
    def max_body_bytes(self) -> int:
        return self.max_file_bytes + self.overhead_bytes

    def applies_to(self, scope: Scope) -> bool:
        return (
            scope["type"] == "http"
            and scope["method"] in self.methods
            and self.compiled.fullmatch(scope["path"]) is not None
        )


@dataclass(frozen=True, slots=True)
class Rejection:
    status: int
    code: str
    message: str


async def send_error(send: Send, rejection: Rejection) -> None:
    body = (
        problem(rejection.status, rejection.code, rejection.message)
        .model_dump_json(exclude_none=True)
        .encode()
    )
    await send(
        {
            "type": "http.response.start",
            "status": rejection.status,
            "headers": [
                (b"content-type", PROBLEM_JSON.encode()),
                (b"content-length", str(len(body)).encode()),
            ],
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


LENGTH_REQUIRED: Final = Rejection(411, "LENGTH_REQUIRED", "Send the upload with a Content-Length header")
LENGTH_NOT_A_NUMBER: Final = Rejection(400, "VALIDATION_ERROR", "Content-Length is not a number")


class UploadSizeLimitMiddleware:
    def __init__(self, app: ASGIApp, limit: UploadLimit) -> None:
        self.app = app
        self.limit = limit
        self.too_large = Rejection(413, "PAYLOAD_TOO_LARGE", too_large_message(limit.max_file_bytes))

    def length_rejection(self, length: int) -> Rejection | None:
        if length < 0:
            return LENGTH_NOT_A_NUMBER
        if length > self.limit.max_body_bytes:
            return self.too_large
        return None

    async def read_body(self, receive: Receive, send: Send, length: int) -> bytes | None:
        allowed = min(length, self.limit.max_body_bytes)
        chunks: list[bytes] = []
        received = 0
        more_body = True
        while more_body:
            message = await receive()
            if message["type"] == "http.disconnect":
                return None
            chunk = message.get("body", b"")
            received += len(chunk)
            if received > allowed:
                await send_error(send, self.too_large)
                return None
            chunks.append(chunk)
            more_body = message.get("more_body", False)
        return b"".join(chunks)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if not self.limit.applies_to(scope):
            await self.app(scope, receive, send)
            return
        length = declared_length(scope)
        if length is None:
            await send_error(send, LENGTH_REQUIRED)
            return
        rejection = self.length_rejection(length)
        if rejection is not None:
            await send_error(send, rejection)
            return
        body = await self.read_body(receive, send, length)
        if body is not None:
            await self.app(scope, replay(body, receive), send)


def replay(body: bytes, receive: Receive) -> Receive:
    delivered = False

    async def replayed() -> Message:
        nonlocal delivered
        if delivered:
            return await receive()
        delivered = True
        return {"type": "http.request", "body": body, "more_body": False}

    return replayed
