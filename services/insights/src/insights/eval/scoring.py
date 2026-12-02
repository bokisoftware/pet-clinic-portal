from collections.abc import Sequence
from dataclasses import dataclass, field

RIGHT_SINGLE_QUOTE = chr(0x2019)


@dataclass(frozen=True, slots=True)
class CaseOutcome:
    case_id: str
    question: str
    expected_title: str
    cited_titles: tuple[str, ...]
    rank: int | None
    error: str | None = None


@dataclass(frozen=True, slots=True)
class RetrievalScore:
    cases: int
    errors: int
    mrr: float
    hit_at: dict[int, float] = field(default_factory=dict)


def normalise_title(title: str) -> str:
    return " ".join(title.casefold().replace(RIGHT_SINGLE_QUOTE, "'").split())


def first_rank(expected_title: str, cited_titles: Sequence[str]) -> int | None:
    wanted = normalise_title(expected_title)
    for index, title in enumerate(cited_titles, start=1):
        if normalise_title(title) == wanted:
            return index
    return None


def reciprocal_rank(rank: int | None) -> float:
    return 1.0 / rank if rank else 0.0


def score(outcomes: Sequence[CaseOutcome], ks: Sequence[int] = (1, 3, 5)) -> RetrievalScore:
    if not outcomes:
        return RetrievalScore(cases=0, errors=0, mrr=0.0, hit_at=dict.fromkeys(ks, 0.0))
    total = len(outcomes)
    return RetrievalScore(
        cases=total,
        errors=sum(1 for outcome in outcomes if outcome.error),
        mrr=round(sum(reciprocal_rank(outcome.rank) for outcome in outcomes) / total, 4),
        hit_at={
            k: round(
                sum(1 for outcome in outcomes if outcome.rank is not None and outcome.rank <= k) / total, 4
            )
            for k in ks
        },
    )
