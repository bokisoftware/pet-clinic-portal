import re
import unicodedata
from typing import Any, Final
from urllib.parse import quote

from fastapi import Response

PDF_MEDIA_TYPE: Final = "application/pdf"


PNG_MEDIA_TYPE: Final = "image/png"


PRIVATE_CACHE: Final = "private, max-age=3600"


NO_STORE: Final = "no-store"


NO_CACHE: Final = "no-cache"


FALLBACK_FILENAME: Final = "download"


def binary_content(*media_types: str) -> dict[str, Any]:
    return {
        "content": {
            media_type: {"schema": {"type": "string", "format": "binary"}} for media_type in media_types
        }
    }


def ascii_filename(filename: str) -> str:
    folded = unicodedata.normalize("NFKD", filename).encode("ascii", "ignore").decode("ascii")
    cleaned = re.sub(r'[^\x20-\x7e]|["\\]', "", folded).strip()
    return cleaned or FALLBACK_FILENAME


def content_disposition(filename: str) -> str:
    fallback = ascii_filename(filename)
    if fallback == filename:
        return f'inline; filename="{fallback}"'
    return f"inline; filename=\"{fallback}\"; filename*=UTF-8''{quote(filename, safe='')}"


def inline_file(content: bytes, media_type: str, filename: str, cache_control: str) -> Response:
    return Response(
        content=content,
        media_type=media_type,
        headers={"content-disposition": content_disposition(filename), "cache-control": cache_control},
    )


def pdf_response(pdf: bytes, filename: str) -> Response:
    return inline_file(pdf, PDF_MEDIA_TYPE, filename, NO_STORE)


def no_content() -> Response:
    return Response(status_code=204)
