import io
from typing import Any

import pytest
from PIL import Image

from documents.files.previews import first_number, render, study_date, text_tag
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
