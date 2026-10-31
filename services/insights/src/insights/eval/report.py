from collections.abc import Sequence
from typing import Any

from insights.eval.scoring import CaseOutcome, RetrievalScore

QUESTION_WIDTH = 48


def shorten(text: str, width: int) -> str:
    return text if len(text) <= width else text[: width - 3] + "..."


def render_table(outcomes: Sequence[CaseOutcome], summary: RetrievalScore) -> str:
    header = ("case", "rank", "question", "cited first")
    rows = [
        (
            outcome.case_id,
            "error" if outcome.error else (str(outcome.rank) if outcome.rank else "-"),
            shorten(outcome.question, QUESTION_WIDTH),
            shorten(outcome.error or (outcome.cited_titles[0] if outcome.cited_titles else "(none)"), 40),
        )
        for outcome in outcomes
    ]
    widths = [max(len(row[column]) for row in [header, *rows]) for column in range(len(header))]
    lines = [
        "  ".join(cell.ljust(widths[index]) for index, cell in enumerate(row)) for row in [header, *rows]
    ]
    lines.insert(1, "  ".join("-" * width for width in widths))
    hits = "  ".join(f"hit@{k} {value:.3f}" for k, value in summary.hit_at.items())
    lines.append("")
    lines.append(f"cases {summary.cases}  errors {summary.errors}  MRR {summary.mrr:.3f}  {hits}")
    return "\n".join(lines)


def report_json(outcomes: Sequence[CaseOutcome], summary: RetrievalScore, base_url: str) -> dict[str, Any]:
    return {
        "baseUrl": base_url,
        "summary": {
            "cases": summary.cases,
            "errors": summary.errors,
            "mrr": summary.mrr,
            "hitAt": {str(k): value for k, value in summary.hit_at.items()},
        },
        "cases": [
            {
                "id": outcome.case_id,
                "question": outcome.question,
                "expectedTitle": outcome.expected_title,
                "citedTitles": list(outcome.cited_titles),
                "rank": outcome.rank,
                "error": outcome.error,
            }
            for outcome in outcomes
        ],
    }
