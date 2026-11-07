import io
import logging
from dataclasses import dataclass
from datetime import date, datetime
from typing import Any, Final

import numpy as np
import pydicom
from PIL import Image, ImageOps
from pydicom.pixels.processing import apply_modality_lut

from documents.files.sniff import FileKind

logger = logging.getLogger(__name__)

PREVIEW_MAX_PX: Final = 1600
MULTI_FRAME_GREY_DIMS: Final = 3
MULTI_FRAME_COLOUR_DIMS: Final = 4
RGB_SAMPLES: Final = 3
THUMBNAIL_MAX_PX: Final = 320
MAX_SOURCE_PIXELS: Final = 40_000_000


class TooManyPixelsError(ValueError):
    pass


def check_pixels(count: int) -> None:
    if count > MAX_SOURCE_PIXELS:
        raise TooManyPixelsError(f"{count} pixels is more than the {MAX_SOURCE_PIXELS} a preview decodes")


def dicom_pixel_count(dataset: pydicom.Dataset) -> int:
    rows = int(dataset.get("Rows") or 0)
    columns = int(dataset.get("Columns") or 0)
    frames = max(int(dataset.get("NumberOfFrames") or 1), 1)
    samples = max(int(dataset.get("SamplesPerPixel") or 1), 1)
    return rows * columns * frames * samples


@dataclass(frozen=True, slots=True)
class DicomInfo:
    modality: str | None
    body_part: str | None
    study_date: date | None


@dataclass(frozen=True, slots=True)
class Rendered:
    preview: bytes | None
    thumbnail: bytes | None
    dicom: DicomInfo | None


def to_png(image: Image.Image, max_px: int) -> bytes:
    copy = image.copy()
    copy.thumbnail((max_px, max_px))
    buffer = io.BytesIO()
    copy.save(buffer, format="PNG", optimize=True)
    return buffer.getvalue()


def first_number(value: Any) -> float | None:
    if value is None:
        return None
    try:
        return float(value[0] if isinstance(value, pydicom.multival.MultiValue) else value)
    except (TypeError, ValueError, IndexError):
        return None


def text_tag(dataset: pydicom.Dataset, name: str) -> str | None:
    value = dataset.get(name)
    text = str(value).strip() if value is not None else ""
    return text or None


def study_date(dataset: pydicom.Dataset) -> date | None:
    raw = text_tag(dataset, "StudyDate")
    if raw is None:
        return None
    try:
        return datetime.strptime(raw, "%Y%m%d").date()
    except ValueError:
        return None


def windowed(dataset: pydicom.Dataset) -> Image.Image:
    check_pixels(dicom_pixel_count(dataset))
    pixels = dataset.pixel_array
    samples = int(dataset.get("SamplesPerPixel", 1))
    if pixels.ndim == MULTI_FRAME_COLOUR_DIMS or (pixels.ndim == MULTI_FRAME_GREY_DIMS and samples == 1):
        pixels = pixels[0]
    if samples == RGB_SAMPLES:
        return Image.fromarray(np.asarray(pixels, dtype=np.uint8))
    values = np.asarray(apply_modality_lut(pixels, dataset), dtype=np.float64)
    center = first_number(dataset.get("WindowCenter"))
    width = first_number(dataset.get("WindowWidth"))
    if center is not None and width is not None and width > 0:
        low, high = center - width / 2, center + width / 2
    else:
        low, high = float(values.min()), float(values.max())
    span = max(high - low, 1e-6)
    scaled = np.clip((values - low) / span, 0.0, 1.0) * 255.0
    image = Image.fromarray(scaled.astype(np.uint8))
    if str(dataset.get("PhotometricInterpretation", "")).upper() == "MONOCHROME1":
        image = ImageOps.invert(image)
    return image


def render_dicom(data: bytes) -> Rendered:
    dataset = pydicom.dcmread(io.BytesIO(data), force=True)
    info = DicomInfo(
        modality=text_tag(dataset, "Modality"),
        body_part=text_tag(dataset, "BodyPartExamined"),
        study_date=study_date(dataset),
    )
    try:
        image = windowed(dataset)
    except Exception as error:
        logger.info("dicom has no renderable pixels", extra={"error": str(error)})
        return Rendered(preview=None, thumbnail=None, dicom=info)
    return Rendered(
        preview=to_png(image, PREVIEW_MAX_PX), thumbnail=to_png(image, THUMBNAIL_MAX_PX), dicom=info
    )


def render_image(data: bytes) -> Rendered:
    with Image.open(io.BytesIO(data)) as opened:
        opened.draft("RGB", (PREVIEW_MAX_PX, PREVIEW_MAX_PX))
        width, height = opened.size
        try:
            check_pixels(width * height)
        except TooManyPixelsError as error:
            logger.info("image too large to preview", extra={"error": str(error)})
            return Rendered(preview=None, thumbnail=None, dicom=None)
        image = ImageOps.exif_transpose(opened).convert("RGB")
    return Rendered(
        preview=to_png(image, PREVIEW_MAX_PX), thumbnail=to_png(image, THUMBNAIL_MAX_PX), dicom=None
    )


def render(kind: FileKind, data: bytes) -> Rendered:
    if kind == "image":
        return render_image(data)
    if kind == "dicom":
        return render_dicom(data)
    return Rendered(preview=None, thumbnail=None, dicom=None)
