from typing import Final, Literal

type FileKind = Literal["image", "pdf", "dicom"]

DICOM_MAGIC_OFFSET: Final = 128


def sniff(data: bytes) -> tuple[FileKind, str] | None:
    if data.startswith(b"\xff\xd8\xff"):
        return "image", "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image", "image/png"
    if data.startswith(b"%PDF-"):
        return "pdf", "application/pdf"
    if len(data) >= DICOM_MAGIC_OFFSET + 4 and data[DICOM_MAGIC_OFFSET : DICOM_MAGIC_OFFSET + 4] == b"DICM":
        return "dicom", "application/dicom"
    return None


def sniff_image(data: bytes) -> str | None:
    found = sniff(data)
    return found[1] if found and found[0] == "image" else None
