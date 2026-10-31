import io
from typing import Final

from pypdf import PdfReader
from pypdf.errors import PdfReadError

PDF_MAGIC: Final = b"%PDF-"
MAX_UPLOAD_BYTES: Final = 5 * 1024 * 1024
PDF_CONTENT_TYPE: Final = "application/pdf"
TEXT_CONTENT_TYPE: Final = "text/plain"


class UnreadableDocumentError(Exception):
    pass


def is_pdf(content: bytes) -> bool:
    return content.startswith(PDF_MAGIC)


def pdf_text(content: bytes) -> str:
    try:
        reader = PdfReader(io.BytesIO(content))
        pages = [page.extract_text() or "" for page in reader.pages]
    except (PdfReadError, ValueError, KeyError, TypeError) as error:
        raise UnreadableDocumentError("The PDF could not be read") from error
    return "\n\n".join(page.strip() for page in pages if page.strip())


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
