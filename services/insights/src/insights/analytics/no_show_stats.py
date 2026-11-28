from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass
from datetime import date
from typing import Final

from insights.analytics.demand_forecast import WEEKDAY_LABELS
from insights.analytics.local_time import local_date
from insights.projection.records import AppointmentRecord

LEAD_TIME_BUCKETS: Final[tuple[tuple[str, int, int | None], ...]] = (
    ("0-1 days", 0, 1),
    ("2-7 days", 2, 7),
    ("8-30 days", 8, 30),
    ("31+ days", 31, None),
)
MONTHS_SHOWN: Final = 12


@dataclass(frozen=True, slots=True)
class RateBucket:
    label: str
    finished: int
    no_shows: int

    @property
    def rate(self) -> float | None:
        return round(self.no_shows / self.finished, 4) if self.finished else None


@dataclass(frozen=True, slots=True)
class NoShowStats:
    overall: RateBucket
    by_weekday: tuple[RateBucket, ...]
    by_lead_time: tuple[RateBucket, ...]
    by_month: tuple[RateBucket, ...]


def bucket(label: str, rows: Iterable[AppointmentRecord]) -> RateBucket:
    selected = list(rows)
    return RateBucket(label=label, finished=len(selected), no_shows=sum(row.is_no_show for row in selected))


def lead_days(row: AppointmentRecord) -> int:
    return max(0, (row.starts_at - row.booked_at).days)


def lead_bucket_label(days: int) -> str:
    for label, low, high in LEAD_TIME_BUCKETS:
        if days >= low and (high is None or days <= high):
            return label
    return LEAD_TIME_BUCKETS[-1][0]


def month_key(day: date) -> str:
    return f"{day.year:04d}-{day.month:02d}"


def previous_months(today: date, count: int) -> list[str]:
    keys = []
    year, month = today.year, today.month
    for _ in range(count):
        keys.append(f"{year:04d}-{month:02d}")
        month -= 1
        if month == 0:
            year, month = year - 1, 12
    return list(reversed(keys))


def grouped(
    rows: Sequence[AppointmentRecord], labels: Sequence[str], key: Callable[[AppointmentRecord], str]
) -> tuple[RateBucket, ...]:
    return tuple(bucket(label, (row for row in rows if key(row) == label)) for label in labels)


def no_show_stats(
    appointments: Iterable[AppointmentRecord],
    timezone: str,
    today: date,
    days: tuple[date, date] | None = None,
) -> NoShowStats:
    finished = [row for row in appointments if row.is_finished]
    rows = (
        finished
        if days is None
        else [row for row in finished if days[0] <= local_date(row.starts_at, timezone) <= days[1]]
    )
    return NoShowStats(
        overall=bucket("all", rows),
        by_weekday=grouped(
            rows, WEEKDAY_LABELS, lambda row: WEEKDAY_LABELS[local_date(row.starts_at, timezone).weekday()]
        ),
        by_lead_time=grouped(
            rows, [label for label, _, _ in LEAD_TIME_BUCKETS], lambda row: lead_bucket_label(lead_days(row))
        ),
        by_month=grouped(
            finished,
            previous_months(today, MONTHS_SHOWN),
            lambda row: month_key(local_date(row.starts_at, timezone)),
        ),
    )
