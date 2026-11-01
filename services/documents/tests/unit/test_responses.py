from documents.api.responses import (
    FALLBACK_FILENAME,
    ascii_filename,
    content_disposition,
    inline_file,
    pdf_response,
)


def test_ascii_names_keep_the_plain_header() -> None:
    assert content_disposition("INV-2026-0042.pdf") == 'inline; filename="INV-2026-0042.pdf"'


def test_non_latin_names_get_an_ascii_fallback_and_an_encoded_original() -> None:
    header = content_disposition("Visit report Čupko.pdf")
    assert header == (
        "inline; filename=\"Visit report Cupko.pdf\"; filename*=UTF-8''Visit%20report%20%C4%8Cupko.pdf"
    )
    header.encode("latin-1")


def test_quotes_and_control_characters_cannot_break_the_header() -> None:
    assert ascii_filename('a"b\\c\r\nd.pdf') == "abcd.pdf"
    assert ascii_filename("Лаки") == FALLBACK_FILENAME
    assert content_disposition('x".pdf').startswith('inline; filename="x.pdf"; filename*=')


def test_inline_responses_carry_type_and_cache_headers() -> None:
    response = inline_file(b"png", "image/png", "Čupko.png", "private, max-age=3600")
    assert response.media_type == "image/png"
    assert response.headers["cache-control"] == "private, max-age=3600"
    assert pdf_response(b"%PDF", "a.pdf").headers["cache-control"] == "no-store"
