from collections import Counter
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from statistics import median
from typing import Final, Literal

from insights.clinics.local_time import local_date
from insights.projection.records import AppointmentRecord

type Metric = Literal["bookings", "visits", "no_shows", "cancellations"]


WEEKS_SHOWN: Final = 26


BASELINE_WEEKS: Final = 12


THRESHOLD: Final = 2.5


MAD_SCALE: Final = 1.4826


MIN_SPREAD: Final = 1.0


METRICS: Final[tuple[Metric, ...]] = ("bookings", "visits", "no_shows", "cancellations")


@dataclass(frozen=True, slots=True)
class WeekCounts:
    week_start: date
    bookings: int
    visits: int
    no_shows: int
    cancellations: int

    def value(self, metric: Metric) -> int:
        counts: dict[Metric, int] = {
            "bookings": self.bookings,
            "visits": self.visits,
            "no_shows": self.no_shows,
            "cancellations": self.cancellations,
        }
        return counts[metric]


@dataclass(frozen=True, slots=True)
class Finding:
    metric: Metric
    week_start: date
    value: int
    expected: float
    score: float

    @property
    def direction(self) -> Literal["up", "down"]:
        return "up" if self.value > self.expected else "down"


@dataclass(frozen=True, slots=True)
class WeeklyReport:
    weeks: tuple[WeekCounts, ...]
    findings: tuple[Finding, ...]


def week_of(day: date) -> date:
    return day - timedelta(days=day.weekday())


def weekly_counts(rows: Iterable[AppointmentRecord], timezone: str, today: date) -> tuple[WeekCounts, ...]:
    last_full = week_of(today) - timedelta(days=7)
    starts = [last_full - timedelta(days=7 * offset) for offset in range(WEEKS_SHOWN - 1, -1, -1)]
    known = set(starts)
    counters: dict[Metric, Counter[date]] = {metric: Counter() for metric in METRICS}

    def add(metric: Metric, moment: datetime) -> None:
        week = week_of(local_date(moment, timezone))
        if week in known:
            counters[metric][week] += 1

    for row in rows:
        add("bookings", row.booked_at)
        if row.status in ("completed", "no_show"):
            add("visits", row.starts_at)
        if row.status == "no_show":
            add("no_shows", row.starts_at)
        if row.status == "cancelled":
            add("cancellations", row.starts_at)
    return tuple(
        WeekCounts(
            week_start=start,
            bookings=counters["bookings"][start],
            visits=counters["visits"][start],
            no_shows=counters["no_shows"][start],
            cancellations=counters["cancellations"][start],
        )
        for start in starts
    )


def robust_score(value: float, baseline: list[int]) -> tuple[float, float]:
    centre = median(baseline)
    spread = max(MAD_SCALE * median(abs(item - centre) for item in baseline), MIN_SPREAD)
    return centre, (value - centre) / spread


def weekly_report(rows: Iterable[AppointmentRecord], timezone: str, today: date) -> WeeklyReport:
    weeks = weekly_counts(rows, timezone, today)
    latest = weeks[-1]
    history = weeks[-1 - BASELINE_WEEKS : -1]
    findings: list[Finding] = []
    if len(history) == BASELINE_WEEKS:
        for metric in METRICS:
            baseline = [week.value(metric) for week in history]
            expected, score = robust_score(latest.value(metric), baseline)
            if abs(score) >= THRESHOLD:
                findings.append(
                    Finding(
                        metric, latest.week_start, latest.value(metric), round(expected, 1), round(score, 2)
                    )
                )
    return WeeklyReport(weeks=weeks, findings=tuple(findings))
