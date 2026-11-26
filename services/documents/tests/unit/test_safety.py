import asyncio
import io
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import numpy as np
import pytest
from pypdf import PdfWriter

from documents.safety.check import ACTIVE_PDF, EXPLICIT, MALWARE, UNCHECKED, SafetySettings, UploadSafety
from documents.safety.clamav import ScanUnavailableError, find_malware
from documents.safety.explicit import EDGE, ExplicitImages, explicit_share, to_input
from documents.safety.pdf import has_active_content
from petportal_service.errors import ApiError
from tests.factories import image_bytes


@asynccontextmanager
async def clamd(reply: bytes) -> AsyncIterator[tuple[int, list[bytes]]]:
    received: list[bytes] = []

    async def serve(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        received.append(await reader.readexactly(len(b"zINSTREAM\0")))
        while True:
            size = int.from_bytes(await reader.readexactly(4), "big")
            if size == 0:
                break
            received.append(await reader.readexactly(size))
        writer.write(reply)
        await writer.drain()
        writer.close()

    server = await asyncio.start_server(serve, "127.0.0.1", 0)
    try:
        yield server.sockets[0].getsockname()[1], received
    finally:
        server.close()
        await server.wait_closed()


def pdf(build: Callable[[PdfWriter], object] | None = None) -> bytes:
    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    if build:
        build(writer)
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()


def settings(port: int = 0, model: str = "") -> SafetySettings:
    return SafetySettings(
        clamav_host="127.0.0.1" if port else "",
        clamav_port=port or 3310,
        timeout_seconds=2.0,
        explicit_model_path=model,
        explicit_threshold=0.85,
    )


class FakeSession:
    def __init__(self, logits: list[float]) -> None:
        self.logits = logits
        self.seen: Any = None

    def get_inputs(self) -> list[Any]:
        return [type("Input", (), {"name": "pixel_values"})()]

    def run(self, _outputs: Any, feed: dict[str, np.ndarray]) -> list[np.ndarray]:
        self.seen = feed["pixel_values"]
        return [np.array([self.logits], dtype=np.float32)]


async def test_clamd_stream_reports_clean_infected_and_unusable_answers() -> None:
    data = b"x" * 150_000
    async with clamd(b"stream: OK\0") as (port, received):
        assert await find_malware(data, "127.0.0.1", port, 2.0) is None
        assert received[0] == b"zINSTREAM\0"
        assert b"".join(received[1:]) == data
    async with clamd(b"stream: Win.Test.EICAR_HDB-1 FOUND\0") as (port, _):
        assert await find_malware(data, "127.0.0.1", port, 2.0) == "Win.Test.EICAR_HDB-1"
    async with clamd(b"INSTREAM size limit exceeded. ERROR\0") as (port, _):
        with pytest.raises(ScanUnavailableError):
            await find_malware(data, "127.0.0.1", port, 2.0)
    async with clamd(b"stream: OK\0") as (port, _):
        closed = port
    with pytest.raises(ScanUnavailableError):
        await find_malware(data, "127.0.0.1", closed, 2.0)


def test_pdfs_with_scripts_attachments_or_passwords_count_as_active() -> None:
    assert has_active_content(pdf()) is False
    assert has_active_content(pdf(lambda writer: writer.add_js("app.alert('x')"))) is True
    assert has_active_content(pdf(lambda writer: writer.add_attachment("a.txt", b"hello"))) is True
    assert has_active_content(pdf(lambda writer: writer.encrypt("secret"))) is True
    assert has_active_content(b"%PDF-1.7 not really a pdf") is True


def test_image_input_and_explicit_share() -> None:
    pixels = to_input(image_bytes(size=(640, 320)))
    assert pixels.shape == (1, 3, EDGE, EDGE)
    assert pixels.dtype == np.float32
    assert float(pixels.min()) >= -1.0 and float(pixels.max()) <= 1.0
    assert explicit_share(np.array([0.0, 0.0])) == pytest.approx(0.5)
    assert explicit_share(np.array([-4.0, 4.0])) > 0.99
    images = ExplicitImages(model_path=Path("unused.onnx"))
    images.session = FakeSession([4.0, -4.0])
    assert images.score(image_bytes(size=(64, 64))) < 0.01
    assert images.session.seen.shape == (1, 3, EDGE, EDGE)


async def test_upload_safety_is_off_without_a_scanner_or_a_model() -> None:
    safety = UploadSafety(settings())
    assert safety.scans_malware is False and safety.scans_images is False
    await safety.check(image_bytes(size=(64, 64)))
    await safety.check(pdf())
    await safety.check(b"plain text")


async def test_upload_safety_refuses_malware_and_fails_closed() -> None:
    async with clamd(b"stream: Eicar FOUND\0") as (port, _):
        with pytest.raises(ApiError) as infected:
            await UploadSafety(settings(port)).check(b"anything")
    assert (infected.value.status, infected.value.message) == (422, MALWARE)
    with pytest.raises(ApiError) as down:
        await UploadSafety(settings(port)).check(b"anything")
    assert (down.value.status, down.value.message) == (503, UNCHECKED)
    async with clamd(b"stream: OK\0") as (port, _):
        await UploadSafety(settings(port)).check(image_bytes(size=(64, 64)))


async def test_upload_safety_refuses_active_pdfs_and_explicit_images(tmp_path: Any) -> None:
    with pytest.raises(ApiError) as active:
        await UploadSafety(settings()).check(pdf(lambda writer: writer.add_js("app.alert('x')")))
    assert (active.value.status, active.value.message) == (422, ACTIVE_PDF)

    model = tmp_path / "model.onnx"
    model.write_bytes(b"stub")
    safety = UploadSafety(settings(model=str(model)))
    assert safety.explicit is not None and safety.scans_images is True
    safety.explicit.session = FakeSession([-4.0, 4.0])
    with pytest.raises(ApiError) as explicit:
        await safety.check(image_bytes(size=(64, 64)))
    assert (explicit.value.status, explicit.value.message) == (422, EXPLICIT)
    safety.explicit.session = FakeSession([4.0, -4.0])
    await safety.check(image_bytes(size=(64, 64)))

    class Broken:
        def get_inputs(self) -> list[Any]:
            raise RuntimeError("model missing")

    safety.explicit.session = Broken()
    with pytest.raises(ApiError) as broken:
        await safety.check(image_bytes(size=(64, 64)))
    assert (broken.value.status, broken.value.message) == (503, UNCHECKED)
