import io
from typing import Any

import pytest
from PIL import Image

from documents.files.previews import (
    MAX_SOURCE_PIXELS,
    TooManyPixelsError,
    check_pixels,
    dicom_pixel_count,
    first_number,
    render,
    study_date,
    text_tag,
)
from documents.files.sniff import sniff, sniff_image
from tests.factories import dicom_bytes, image_bytes


def size_of(png: bytes | None) -> tuple[int, int]:
    assert png is not None
    with Image.open(io.BytesIO(png)) as image:
        width, height = image.size
    return int(width), int(height)


def test_sniffs_by_content_not_by_name() -> None:
    assert sniff(image_bytes("JPEG")) == ("image", "image/jpeg")
    assert sniff(image_bytes("PNG")) == ("image", "image/png")
    assert sniff(b"%PDF-1.7 rest") == ("pdf", "application/pdf")
    assert sniff(dicom_bytes()) == ("dicom", "application/dicom")
    assert sniff(b"GIF89a....") is None
    assert sniff(b"short") is None
    assert sniff_image(image_bytes("PNG")) == "image/png"
    assert sniff_image(b"%PDF-1.7") is None


def test_images_get_a_preview_and_a_thumbnail_within_their_limits() -> None:
    rendered = render("image", image_bytes("JPEG", (2400, 1200)))
    assert size_of(rendered.preview) == (1600, 800)
    assert size_of(rendered.thumbnail) == (320, 160)
    assert rendered.dicom is None
    assert render("pdf", b"%PDF-1.7").preview is None


@pytest.mark.parametrize(
    "options",
    [{}, {"photometric": "MONOCHROME1"}, {"frames": 3}, {"rgb": True}, {"window": None}],
    ids=["windowed", "inverted", "multi-frame", "rgb", "min-max"],
)
def test_dicom_renders_with_its_metadata(options: dict[str, Any]) -> None:
    rendered = render("dicom", dicom_bytes(**options))
    assert size_of(rendered.preview) == (48, 64)
    assert rendered.dicom is not None
    assert rendered.dicom.modality == "DX"
    assert rendered.dicom.body_part == "CHEST"
    assert str(rendered.dicom.study_date) == "2026-10-30"


def test_inverted_dicom_is_brighter_where_the_plain_one_is_dark() -> None:
    plain = Image.open(io.BytesIO(render("dicom", dicom_bytes()).preview or b""))
    inverted = Image.open(io.BytesIO(render("dicom", dicom_bytes(photometric="MONOCHROME1")).preview or b""))
    assert plain.getpixel((0, 0)) == 0
    assert inverted.getpixel((0, 0)) == 255


def test_dicom_without_pixels_or_with_a_bad_date_keeps_what_it_can() -> None:
    rendered = render("dicom", dicom_bytes(with_pixels=False, study_date="2026-1"))
    assert rendered.preview is None and rendered.thumbnail is None
    assert rendered.dicom is not None and rendered.dicom.study_date is None


def test_tag_helpers_handle_missing_and_odd_values() -> None:
    import pydicom

    dataset = pydicom.Dataset()
    assert text_tag(dataset, "Modality") is None
    assert study_date(dataset) is None
    assert first_number(None) is None
    assert first_number("abc") is None
    assert first_number(pydicom.multival.MultiValue(float, [40.0, 80.0])) == 40.0


def png_header_claiming(width: int, height: int) -> bytes:
    import struct
    import zlib

    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    chunk = b"IHDR" + header
    ihdr = struct.pack(">I", len(header)) + chunk + struct.pack(">I", zlib.crc32(chunk))
    idat_data = zlib.compress(b"\x00" * 1024)
    idat = (
        struct.pack(">I", len(idat_data))
        + b"IDAT"
        + idat_data
        + struct.pack(">I", zlib.crc32(b"IDAT" + idat_data))
    )
    end = struct.pack(">I", 0) + b"IEND" + struct.pack(">I", zlib.crc32(b"IEND"))
    return b"\x89PNG\r\n\x1a\n" + ihdr + idat + end


def test_images_claiming_too_many_pixels_are_kept_without_decoding() -> None:
    rendered = render("image", png_header_claiming(MAX_SOURCE_PIXELS // 1000 + 1, 1000))
    assert rendered.preview is None and rendered.thumbnail is None


def test_large_jpegs_decode_at_a_reduced_scale() -> None:
    rendered = render("image", image_bytes("JPEG", (8000, 6000)))
    assert size_of(rendered.preview) == (1600, 1200)


def test_dicom_claiming_too_many_pixels_keeps_its_metadata_only() -> None:
    import pydicom

    dataset = pydicom.dcmread(io.BytesIO(dicom_bytes(frames=3)))
    assert dicom_pixel_count(dataset) == 64 * 48 * 3
    dataset.Rows = 50_000
    dataset.Columns = 50_000
    buffer = io.BytesIO()
    dataset.save_as(buffer)
    rendered = render("dicom", buffer.getvalue())
    assert rendered.preview is None
    assert rendered.dicom is not None and rendered.dicom.modality == "DX"
    with pytest.raises(TooManyPixelsError):
        check_pixels(MAX_SOURCE_PIXELS + 1)
