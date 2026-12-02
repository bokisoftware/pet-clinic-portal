from dataclasses import dataclass
from datetime import date
from importlib.resources import files
from typing import Any, Final

from insights.llm.client import JsonChatClient, JsonCompletionRequest, LlmError
from insights.records.candidates import (
    CANDIDATE_RESPONSE_SCHEMA,
    RecordCandidate,
    VaccinationCandidate,
    VisitCandidate,
    candidate_to_wire,
    parse_candidate,
)
from insights.records.constants import MAX_PROMPT_CHARS

EXTRACT_PROMPT = (files("insights.records") / "extract_prompt.md").read_text(encoding="utf-8")

EXTRACTION_MAX_TOKENS: Final = 2500


MONTH_NAMES: Final = (
    "january",
    "february",
    "march",
    "april",
    "may",
    "june",
    "july",
    "august",
    "september",
    "october",
    "november",
    "december",
)


@dataclass(frozen=True, slots=True)
class ExtractionResult:
    records: list[dict[str, Any]]
    dropped: int
    source_chars: int
    truncated: bool


TEEN_DAYS: Final = range(11, 14)


def validated_candidates(answer: Any) -> tuple[list[RecordCandidate], int]:
    raw_records = answer.get("records") if isinstance(answer, dict) else None
    if not isinstance(raw_records, list):
        raise LlmError("The model answer has no records list")
    parsed = [parse_candidate(raw) for raw in raw_records]
    valid = [candidate for candidate in parsed if candidate is not None]
    return valid, len(raw_records) - len(valid)


def ordinal(day: int) -> str:
    suffix = "th" if day % 100 in TEEN_DAYS else {1: "st", 2: "nd", 3: "rd"}.get(day % 10, "th")
    return f"{day}{suffix}"


def date_spellings(day: date) -> set[str]:
    numeric = {
        day.isoformat(),
        f"{day.day:02d}.{day.month:02d}.{day.year}",
        f"{day.day}.{day.month}.{day.year}",
        f"{day.day:02d}/{day.month:02d}/{day.year}",
        f"{day.day}/{day.month}/{day.year}",
        f"{day.month:02d}/{day.day:02d}/{day.year}",
        f"{day.month}/{day.day}/{day.year}",
    }
    worded = set()
    for month in {MONTH_NAMES[day.month - 1], MONTH_NAMES[day.month - 1][:3]}:
        for number in {str(day.day), f"{day.day:02d}", ordinal(day.day)}:
            worded |= {
                f"{number} {month} {day.year}",
                f"{number} of {month} {day.year}",
                f"{month} {number}, {day.year}",
                f"{month} {number} {day.year}",
            }
    return numeric | worded


def date_mentioned(day: date, text: str) -> bool:
    lowered = " ".join(text.lower().split())
    return any(spelling.lower() in lowered for spelling in date_spellings(day))


def without_unmentioned_due_dates(candidate: RecordCandidate, text: str) -> RecordCandidate:
    if (
        isinstance(candidate, VaccinationCandidate)
        and candidate.data.next_due_at
        and not date_mentioned(candidate.data.next_due_at, text)
    ):
        return candidate.model_copy(update={"data": candidate.data.model_copy(update={"next_due_at": None})})
    if (
        isinstance(candidate, VisitCandidate)
        and candidate.data.follow_up_at
        and not date_mentioned(candidate.data.follow_up_at, text)
    ):
        return candidate.model_copy(update={"data": candidate.data.model_copy(update={"follow_up_at": None})})
    return candidate


async def extract_records(client: JsonChatClient, source: str) -> ExtractionResult:
    prompt_text = source[:MAX_PROMPT_CHARS]
    answer = await client.complete_json(
        JsonCompletionRequest(
            system=EXTRACT_PROMPT,
            user=f"Document text:\n\n{prompt_text}",
            schema_name="records",
            schema=CANDIDATE_RESPONSE_SCHEMA,
            max_tokens=EXTRACTION_MAX_TOKENS,
        )
    )
    candidates, invalid = validated_candidates(answer)
    grounded = [
        without_unmentioned_due_dates(candidate, prompt_text)
        for candidate in candidates
        if date_mentioned(candidate.occurred_at, prompt_text)
    ]
    return ExtractionResult(
        records=[candidate_to_wire(candidate) for candidate in grounded],
        dropped=invalid + len(candidates) - len(grounded),
        source_chars=len(source),
        truncated=len(source) > MAX_PROMPT_CHARS,
    )
