import io
from typing import Any, Final

from pypdf import PdfReader
from pypdf.errors import PyPdfError

ACTIVE_ACTIONS: Final = frozenset(
    {"/JavaScript", "/Launch", "/ImportData", "/SubmitForm", "/GoToR", "/GoToE"}
)
RAW_MARKERS: Final = (b"/JavaScript", b"/JS", b"/Launch", b"/EmbeddedFile", b"/RichMedia", b"/XFA")
MAX_PAGES_CHECKED: Final = 200


def resolved(value: Any) -> Any:
    return value.get_object() if hasattr(value, "get_object") else value


def is_active_action(action: Any) -> bool:
    found = resolved(action)
    return isinstance(found, dict) and str(found.get("/S")) in ACTIVE_ACTIONS


def catalog_is_active(root: Any) -> bool:
    if "/AA" in root or is_active_action(root.get("/OpenAction")):
        return True
    names = resolved(root.get("/Names")) or {}
    form = resolved(root.get("/AcroForm")) or {}
    return "/JavaScript" in names or "/EmbeddedFiles" in names or "/XFA" in form


def page_is_active(page: Any) -> bool:
    if "/AA" in page:
        return True
    for annotation in resolved(page.get("/Annots")) or []:
        found = resolved(annotation)
        if isinstance(found, dict) and ("/AA" in found or is_active_action(found.get("/A"))):
            return True
    return False


def has_active_content(data: bytes) -> bool:
    if any(marker in data for marker in RAW_MARKERS):
        return True
    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            return True
        if catalog_is_active(resolved(reader.trailer["/Root"])):
            return True
        return any(page_is_active(page) for page in reader.pages[:MAX_PAGES_CHECKED])
    except (PyPdfError, KeyError, ValueError, RecursionError):
        return True
