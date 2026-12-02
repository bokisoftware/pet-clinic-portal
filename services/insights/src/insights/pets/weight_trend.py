from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta
from statistics import median
from typing import Final, Literal

from insights.pets.robust_line import Line, theil_sen

type WeightVerdict = Literal["stable", "gaining", "losing"]


DAYS_PER_MONTH: Final = 30.4375


MIN_TREND_POINTS: Final = 2


SECONDS_PER_DAY: Final = 86400.0


MIN_PRIOR_POINTS_FOR_EXPECTATION: Final = 3


PROJECTION_DAYS: Final = 90


PROJECTION_STEP_DAYS: Final = 15


@dataclass(frozen=True, slots=True)
class WeightPoint:
    measured_at: datetime
    kg: float


@dataclass(frozen=True, slots=True)
class AnomalyThresholds:
    min_delta_pct: float = 7.0
    min_delta_kg: float = 0.3


DEFAULT_THRESHOLDS: Final = AnomalyThresholds()


@dataclass(frozen=True, slots=True)
class Expectation:
    expected_kg: float
    delta_kg: float
    delta_pct: float
    anomaly: bool


@dataclass(frozen=True, slots=True)
class WeightTrend:
    history: tuple[WeightPoint, ...]
    slope_kg_per_month: float | None
    slope_pct_per_month: float | None
    last: WeightPoint | None
    expectation: Expectation | None
    projection: tuple[WeightPoint, ...]
    verdict: WeightVerdict | None


def days_between(origin: datetime, moment: datetime) -> float:
    return (moment - origin).total_seconds() / SECONDS_PER_DAY


def fit_points(points: Sequence[WeightPoint], origin: datetime) -> Line:
    return theil_sen([days_between(origin, p.measured_at) for p in points], [p.kg for p in points])


def classify_verdict(pct_per_month: float, stable_band_pct: float = 1.0) -> WeightVerdict:
    if pct_per_month >= stable_band_pct:
        return "gaining"
    if pct_per_month <= -stable_band_pct:
        return "losing"
    return "stable"


def expect_weight(
    prior: Sequence[WeightPoint], latest: WeightPoint, thresholds: AnomalyThresholds = DEFAULT_THRESHOLDS
) -> Expectation | None:
    earlier = sorted((p for p in prior if p.measured_at < latest.measured_at), key=lambda p: p.measured_at)
    if len(earlier) < MIN_PRIOR_POINTS_FOR_EXPECTATION:
        return None
    origin = earlier[0].measured_at
    expected = fit_points(earlier, origin).at(days_between(origin, latest.measured_at))
    if expected <= 0:
        return None
    delta = latest.kg - expected
    delta_pct = delta / expected * 100.0
    anomaly = abs(delta_pct) >= thresholds.min_delta_pct and abs(delta) >= thresholds.min_delta_kg
    return Expectation(
        expected_kg=round(expected, 3),
        delta_kg=round(delta, 3),
        delta_pct=round(delta_pct, 2),
        anomaly=anomaly,
    )


def project(line: Line, origin: datetime, start: datetime) -> tuple[WeightPoint, ...]:
    return tuple(
        WeightPoint(
            measured_at=start + timedelta(days=offset),
            kg=round(max(0.0, line.at(days_between(origin, start) + offset)), 3),
        )
        for offset in range(0, PROJECTION_DAYS + 1, PROJECTION_STEP_DAYS)
    )


def weight_trend(
    points: Sequence[WeightPoint], thresholds: AnomalyThresholds = DEFAULT_THRESHOLDS
) -> WeightTrend:
    history = tuple(sorted(points, key=lambda p: p.measured_at))
    if not history:
        return WeightTrend(history, None, None, None, None, (), None)
    last = history[-1]
    expectation = expect_weight(history[:-1], last, thresholds)
    if len(history) < MIN_TREND_POINTS or history[0].measured_at == last.measured_at:
        return WeightTrend(history, None, None, last, expectation, (), None)
    origin = history[0].measured_at
    line = fit_points(history, origin)
    slope_per_month = line.slope * DAYS_PER_MONTH
    pct_per_month = slope_per_month / median(p.kg for p in history) * 100.0
    return WeightTrend(
        history=history,
        slope_kg_per_month=round(slope_per_month, 4),
        slope_pct_per_month=round(pct_per_month, 3),
        last=last,
        expectation=expectation,
        projection=project(line, origin, last.measured_at),
        verdict=classify_verdict(pct_per_month),
    )
