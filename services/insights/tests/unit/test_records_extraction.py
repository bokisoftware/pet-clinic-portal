import asyncio
import io
import json
import time
from datetime import date
from pathlib import Path
from typing import Any

import pytest

from insights.llm.client import LlmError
from insights.llm.fake import FakeJsonChatClient
from insights.llm.prompts import load_prompt, render_prompt
from insights.records_import.candidates import candidate_to_wire, parse_candidate
from insights.records_import.extraction import (
    date_mentioned,
    extract_records,
    ordinal,
    validated_candidates,
)
from insights.records_import.limits import MAX_PROMPT_CHARS
from insights.records_import.pdf_worker import extract_limited, run
from insights.records_import.source_text import (
    UnreadableDocumentError,
    is_pdf,
    normalise_whitespace,
    parse_worker_output,
    pdf_text_isolated,
    plain_text,
)
from tests.pdf_builder import minimal_pdf, multi_page_pdf, slow_pdf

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
    text = extract_limited(content)
    assert "14 March 2026" in text
    assert "32.4 kg (stable)" in text


def test_extraction_stops_at_the_page_cap() -> None:
    text = extract_limited(multi_page_pdf([f"page {number} of forty" for number in range(1, 41)]))
    assert "page 30 of forty" in text
    assert "page 31 of forty" not in text


def test_extraction_stops_once_enough_text_is_read() -> None:
    pages = [f"page{number} " + "w" * 1100 for number in range(1, 11)]
    text = extract_limited(multi_page_pdf(pages), max_chars=3000)
    assert "page3 " in text
    assert "page4 " not in text


def test_worker_reads_past_the_prompt_limit_so_truncation_is_reported() -> None:
    pages = [f"p{number:02d}" + "w" * (MAX_PROMPT_CHARS // 12 - 3) for number in range(1, 15)]
    text = extract_limited(multi_page_pdf(pages))
    assert "p13" in text
    assert "p14" not in text
    assert len(text) > MAX_PROMPT_CHARS


def test_worker_reports_text_or_error_as_json() -> None:
    sink = io.StringIO()
    assert run(io.BytesIO(minimal_pdf(["Weight 3 kg"])), sink) == 0
    assert json.loads(sink.getvalue()) == {"text": "Weight 3 kg"}
    broken = io.StringIO()
    run(io.BytesIO(b"%PDF-1.4 garbage"), broken)
    assert "error" in json.loads(broken.getvalue())


def test_worker_output_parsing() -> None:
    assert parse_worker_output(b'{"text": "ok"}') == "ok"
    for output in (b"", b"not json", b'{"error": "PdfReadError"}', b"[1]"):
        with pytest.raises(UnreadableDocumentError):
            parse_worker_output(output)


async def test_isolated_extraction_runs_in_a_subprocess() -> None:
    text = await pdf_text_isolated(minimal_pdf(["Visit on 14 March 2026"]), timeout_seconds=30)
    assert text == "Visit on 14 March 2026"
    with pytest.raises(UnreadableDocumentError, match="could not be read"):
        await pdf_text_isolated(b"%PDF-1.4 garbage", timeout_seconds=30)


async def test_pathological_pdf_is_killed_at_the_timeout_without_blocking_the_loop(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    spawned: list[asyncio.subprocess.Process] = []
    original = asyncio.create_subprocess_exec

    async def tracking(*args: Any, **kwargs: Any) -> asyncio.subprocess.Process:
        process = await original(*args, **kwargs)
        spawned.append(process)
        return process

    monkeypatch.setattr(asyncio, "create_subprocess_exec", tracking)
    content = slow_pdf()
    assert len(content) < 100_000
    ticks = 0

    async def heartbeat() -> None:
        nonlocal ticks
        while True:
            await asyncio.sleep(0.05)
            ticks += 1

    beating = asyncio.create_task(heartbeat())
    started = time.monotonic()
    with pytest.raises(UnreadableDocumentError, match="took too long"):
        await pdf_text_isolated(content, timeout_seconds=1.5)
    elapsed = time.monotonic() - started
    beating.cancel()
    assert elapsed < 5
    assert ticks >= 15
    assert len(spawned) == 1
    assert spawned[0].returncode is not None


def test_text_decoding() -> None:
    with pytest.raises(UnreadableDocumentError):
        plain_text(b"\xff\xfe\xfa")
    assert plain_text(b"  Weight 3 kg  ") == "Weight 3 kg"
    assert not is_pdf(b"hello")


def test_whitespace_is_normalised() -> None:
    assert normalise_whitespace("a   b\n\n\n\nc\t d\n") == "a b\n\nc d"


def test_prompts_load_and_render() -> None:
    assert "occurredAt" in load_prompt("records-extract")
    assert render_prompt("records-extract", {"unused": "x"}) == load_prompt("records-extract")


def test_lab_imaging_procedure_and_allergy_candidates_round_trip() -> None:
    raws = [
        {
            "kind": "lab",
            "occurredAt": "2026-03-01",
            "data": {
                "test": "ALT",
                "result": "210",
                "unit": "U/L",
                "referenceRange": "10-125",
                "flag": "high",
            },
        },
        {
            "kind": "imaging",
            "occurredAt": "2026-03-01",
            "data": {"modality": "xray", "region": "Thorax", "findings": "Clear"},
        },
        {"kind": "procedure", "occurredAt": "2026-03-01", "data": {"procedure": "Dental cleaning"}},
        {
            "kind": "allergy",
            "occurredAt": "2026-03-01",
            "data": {"substance": "Penicillin", "severity": "severe"},
        },
    ]
    for raw in raws:
        candidate = parse_candidate(raw)
        assert candidate is not None
        assert candidate_to_wire(candidate) == raw
    defaults = parse_candidate(
        {"kind": "imaging", "occurredAt": "2026-03-01", "data": {"region": "Hip", "findings": "OK"}}
    )
    assert defaults is not None and candidate_to_wire(defaults)["data"]["modality"] == "other"
    assert (
        parse_candidate({"kind": "lab", "occurredAt": "2026-03-01", "data": {"test": "ALT", "flag": "x"}})
        is None
    )
    assert (
        parse_candidate({"kind": "allergy", "occurredAt": "2026-03-01", "data": {"severity": "mild"}}) is None
    )
