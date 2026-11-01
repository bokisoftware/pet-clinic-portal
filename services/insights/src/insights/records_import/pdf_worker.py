import io
import json
import resource
import sys
from typing import BinaryIO, Final, TextIO

from pypdf import PdfReader

from insights.records_import.limits import MAX_PROMPT_CHARS

MAX_PAGES: Final = 30
MEMORY_LIMIT_BYTES: Final = 768 * 1024 * 1024


def extract_limited(content: bytes, max_pages: int = MAX_PAGES, max_chars: int = MAX_PROMPT_CHARS) -> str:
    reader = PdfReader(io.BytesIO(content))
    pages: list[str] = []
    total = 0
    for page in reader.pages[:max_pages]:
        text = (page.extract_text() or "").strip()
        if text:
            pages.append(text)
            total += len(text)
        if total > max_chars:
            break
    return "\n\n".join(pages)


def run(source: BinaryIO, sink: TextIO) -> int:
    try:
        result = {"text": extract_limited(source.read())}
    except Exception as error:
        result = {"error": type(error).__name__}
    sink.write(json.dumps(result))
    sink.flush()
    return 0


def limit_memory() -> None:
    resource.setrlimit(resource.RLIMIT_AS, (MEMORY_LIMIT_BYTES, MEMORY_LIMIT_BYTES))


if __name__ == "__main__":
    limit_memory()
    sys.exit(run(sys.stdin.buffer, sys.stdout))
