from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date, timedelta
from statistics import fmean
from typing import Final

import numpy as np

WEEKDAY_LABELS: Final = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")


HORIZON_DAYS: Final = 28


HISTORY_WEEKS: Final = 8


SEASONAL_NAIVE_WEIGHT: Final = 0.5


INTERVAL_QUANTILES: Final = (0.1, 0.9)


INTERVAL_COVERAGE: Final = round(INTERVAL_QUANTILES[1] - INTERVAL_QUANTILES[0], 2)


METHOD: Final = (
    "Each day is 0.5 x the same weekday last week plus 0.5 x the mean of that weekday over the trailing "
    "8 weeks; the 80% interval adds the 10th and 90th percentile of the errors this method made over "
    "the last 8 weeks."
)


@dataclass(frozen=True, slots=True)
class ForecastDay:
    day: date
    expected: float
    lower: float
    upper: float
    booked: int


@dataclass(frozen=True, slots=True)
class WeekdayAverage:
    weekday: str
    average: float


@dataclass(frozen=True, slots=True)
class DailyCount:
    day: date
    count: int


@dataclass(frozen=True, slots=True)
class DemandForecast:
    days: tuple[ForecastDay, ...]
    weekday_averages: tuple[WeekdayAverage, ...]
    actuals: tuple[DailyCount, ...]
    residual_count: int


def same_weekday_history(
    counts: Mapping[date, int], target: date, as_of: date, first_day: date, weeks: int
) -> list[int]:
    start = target - timedelta(weeks=(target - as_of).days // 7 + 1)
    days = [start - timedelta(weeks=offset) for offset in range(weeks)]
    return [counts.get(day, 0) for day in days if day >= first_day]


def estimate_day(
    counts: Mapping[date, int], target: date, as_of: date, first_day: date, weeks: int = HISTORY_WEEKS
) -> float | None:
    history = same_weekday_history(counts, target, as_of, first_day, weeks)
    if not history:
        return None
    return SEASONAL_NAIVE_WEIGHT * history[0] + (1 - SEASONAL_NAIVE_WEIGHT) * fmean(history)


def backtest_residuals(
    counts: Mapping[date, int], today: date, first_day: date, weeks: int = HISTORY_WEEKS
) -> list[float]:
    residuals: list[float] = []
    for offset in range(weeks * 7, 0, -1):
        day = today - timedelta(days=offset)
        if day < first_day:
            continue
        estimate = estimate_day(counts, day, day, first_day, weeks)
        if estimate is not None:
            residuals.append(counts.get(day, 0) - estimate)
    return residuals


def interval_offsets(residuals: list[float]) -> tuple[float, float]:
    if not residuals:
        return 0.0, 0.0
    low, high = np.quantile(np.asarray(residuals, dtype=np.float64), INTERVAL_QUANTILES)
    return float(low), float(high)


def weekday_averages(
    counts: Mapping[date, int], today: date, first_day: date, weeks: int = HISTORY_WEEKS
) -> tuple[WeekdayAverage, ...]:
    window = [today - timedelta(days=offset) for offset in range(weeks * 7, 0, -1)]
    averages = []
    for weekday, label in enumerate(WEEKDAY_LABELS):
        values = [counts.get(day, 0) for day in window if day.weekday() == weekday and day >= first_day]
        averages.append(WeekdayAverage(weekday=label, average=round(fmean(values), 2) if values else 0.0))
    return tuple(averages)


def forecast_demand(
    counts: Mapping[date, int],
    booked: Mapping[date, int],
    today: date,
    horizon_days: int = HORIZON_DAYS,
    weeks: int = HISTORY_WEEKS,
) -> DemandForecast:
    past_days = [day for day in counts if day < today]
    first_day = min(past_days) if past_days else today
    residuals = backtest_residuals(counts, today, first_day, weeks)
    low_offset, high_offset = interval_offsets(residuals)
    days = []
    for offset in range(1, horizon_days + 1):
        day = today + timedelta(days=offset)
        estimate = max(0.0, estimate_day(counts, day, today, first_day, weeks) or 0.0)
        days.append(
            ForecastDay(
                day=day,
                expected=round(estimate, 2),
                lower=round(max(0.0, estimate + min(0.0, low_offset)), 2),
                upper=round(estimate + max(0.0, high_offset), 2),
                booked=booked.get(day, 0),
            )
        )
    actuals = tuple(
        DailyCount(day=day, count=counts.get(day, 0))
        for day in (today - timedelta(days=offset) for offset in range(weeks * 7, 0, -1))
    )
    return DemandForecast(
        days=tuple(days),
        weekday_averages=weekday_averages(counts, today, first_day, weeks),
        actuals=actuals,
        residual_count=len(residuals),
    )
