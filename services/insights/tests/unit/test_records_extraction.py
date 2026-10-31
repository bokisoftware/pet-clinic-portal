import json
from datetime import date
from pathlib import Path
from typing import Any

import pytest

from insights.llm.client import LlmError
from insights.llm.fake import FakeJsonChatClient
from insights.llm.prompts import load_prompt, render_prompt
from insights.records_import.candidates import parse_candidate
from insights.records_import.extraction import (
    MAX_PROMPT_CHARS,
    date_mentioned,
    extract_records,
    ordinal,
    validated_candidates,
)
from insights.records_import.source_text import (
    UnreadableDocumentError,
    is_pdf,
    normalise_whitespace,
    pdf_text,
    plain_text,
)
from tests.pdf_builder import minimal_pdf

GOLDEN = Path(__file__).resolve().parents[1] / "golden"


def golden(name: str) -> Any:
    return json.loads((GOLDEN / name).read_text())


async def test_golden_discharge_letter() -> None:
    text = (GOLDEN / "discharge_letter.txt").read_text()
    client = FakeJsonChatClient([golden("discharge_letter.answer.json")])
    result = await extract_records(client, text)
    expected = golden("discharge_letter.expected.json")
    assert result.records == expected["records"]
    assert result.dropped == expected["dropped"]
    assert result.source_chars == len(text)
    assert result.truncated is False
    [request] = client.requests
    assert "Never guess" in request.system
    assert request.schema_name == "records"
    assert request.schema["required"] == ["records"]
    assert "14 March 2026" in request.user


async def test_long_text_is_truncated_for_the_model() -> None:
    client = FakeJsonChatClient([{"records": []}])
    result = await extract_records(client, "x" * (MAX_PROMPT_CHARS + 50))
    assert result.truncated is True
    assert result.source_chars == MAX_PROMPT_CHARS + 50
    assert len(client.requests[0].user) < MAX_PROMPT_CHARS + 100


async def test_answer_without_records_list_is_an_error() -> None:
    with pytest.raises(LlmError):
        await extract_records(FakeJsonChatClient([{"items": []}]), "text")
    with pytest.raises(LlmError):
        validated_candidates(["not", "a", "dict"])


async def test_fake_client_without_answers_or_with_error() -> None:
    with pytest.raises(LlmError, match="no answer"):
        await extract_records(FakeJsonChatClient(), "text")
    with pytest.raises(LlmError, match="down"):
        await extract_records(FakeJsonChatClient(error=LlmError("down")), "text")


@pytest.mark.parametrize(
    "raw",
    [
        {"kind": "weight", "occurredAt": "2026-3-1", "data": {"kg": 3}},
        {"kind": "weight", "occurredAt": "2026-02-30", "data": {"kg": 3}},
        {"kind": "visit", "occurredAt": "2026-03-01", "data": {"medications": []}},
        {"kind": "note", "occurredAt": "2026-03-01", "data": {"text": "   "}},
        {
            "kind": "medication",
            "occurredAt": "2026-03-01",
            "data": {"name": "A", "dosage": "1", "durationDays": 0},
        },
        {"kind": "surgery", "occurredAt": "2026-03-01", "data": {}},
    ],
)
def test_invalid_candidates_are_rejected(raw: dict[str, Any]) -> None:
    assert parse_candidate(raw) is None


@pytest.mark.parametrize(
    "spelling",
    [
        "2026-03-04",
        "04.03.2026",
        "4.3.2026",
        "04/03/2026",
        "03/04/2026",
        "4 March 2026",
        "4th of March 2026",
        "March 4th, 2026",
        "Mar 4 2026",
        "4 MAR 2026",
    ],
)
def test_date_spellings_are_recognised(spelling: str) -> None:
    assert date_mentioned(date(2026, 3, 4), f"seen on {spelling} at the clinic")


def test_unmentioned_date_is_not_recognised() -> None:
    assert not date_mentioned(date(2026, 3, 5), "seen on 4 March 2026")


def test_ordinals() -> None:
    assert [ordinal(day) for day in (1, 2, 3, 4, 11, 12, 13, 21, 22, 23)] == [
        "1st",
        "2nd",
        "3rd",
        "4th",
        "11th",
        "12th",
        "13th",
        "21st",
        "22nd",
        "23rd",
    ]


def test_pdf_text_extraction() -> None:
    content = minimal_pdf(["Visit on 14 March 2026", "Weight 32.4 kg (stable)"])
    assert is_pdf(content)
    text = pdf_text(content)
    assert "14 March 2026" in text
    assert "32.4 kg (stable)" in text


def test_broken_pdf_and_text_decoding() -> None:
    with pytest.raises(UnreadableDocumentError):
        pdf_text(b"%PDF-1.4 garbage")
    with pytest.raises(UnreadableDocumentError):
        plain_text(b"\xff\xfe\xfa")
    assert plain_text("  Weight 3 kg  ".encode()) == "Weight 3 kg"
    assert not is_pdf(b"hello")


def test_whitespace_is_normalised() -> None:
    assert normalise_whitespace("a   b\n\n\n\nc\t d\n") == "a b\n\nc d"


def test_prompts_load_and_render() -> None:
    assert "occurredAt" in load_prompt("records-extract")
    assert render_prompt("records-extract", {"unused": "x"}) == load_prompt("records-extract")
