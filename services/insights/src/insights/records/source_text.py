import asyncio
import contextlib
import json
import sys
from typing import Final

PDF_MAGIC: Final = b"%PDF-"


MAX_UPLOAD_BYTES: Final = 5 * 1024 * 1024


PDF_CONTENT_TYPE: Final = "application/pdf"


TEXT_CONTENT_TYPE: Final = "text/plain"


WORKER_MODULE: Final = "insights.records.pdf_worker"


DEFAULT_PDF_TIMEOUT_SECONDS: Final = 20.0


MAX_CONCURRENT_PDF_WORKERS: Final = 2


pdf_worker_slots = asyncio.Semaphore(MAX_CONCURRENT_PDF_WORKERS)


class UnreadableDocumentError(Exception):
    pass


def is_pdf(content: bytes) -> bool:
    return content.startswith(PDF_MAGIC)


def parse_worker_output(output: bytes) -> str:
    try:
        result = json.loads(output)
    except ValueError as error:
        raise UnreadableDocumentError("The PDF could not be read") from error
    text = result.get("text") if isinstance(result, dict) else None
    if not isinstance(text, str):
        raise UnreadableDocumentError("The PDF could not be read")
    return text


async def pdf_text_isolated(content: bytes, timeout_seconds: float = DEFAULT_PDF_TIMEOUT_SECONDS) -> str:
    async with pdf_worker_slots:
        process = await asyncio.create_subprocess_exec(
            sys.executable,
            "-m",
            WORKER_MODULE,
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL,
        )
        try:
            output, _ = await asyncio.wait_for(process.communicate(content), timeout=timeout_seconds)
        except TimeoutError as error:
            raise UnreadableDocumentError("The PDF took too long to read") from error
        finally:
            if process.returncode is None:
                with contextlib.suppress(ProcessLookupError):
                    process.kill()
                await process.wait()
    return parse_worker_output(output)


def plain_text(content: bytes) -> str:
    try:
        return content.decode("utf-8").strip()
    except UnicodeDecodeError as error:
        raise UnreadableDocumentError("The text file is not UTF-8") from error


def normalise_whitespace(text: str) -> str:
    lines = [" ".join(line.split()) for line in text.splitlines()]
    collapsed: list[str] = []
    for line in lines:
        if line or (collapsed and collapsed[-1]):
            collapsed.append(line)
    return "\n".join(collapsed).strip()
