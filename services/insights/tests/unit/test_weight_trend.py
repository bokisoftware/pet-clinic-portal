from datetime import timedelta

import pytest

from insights.analytics.robust_line import theil_sen
from insights.analytics.weight_trend import (
    AnomalyThresholds,
    WeightPoint,
    classify_verdict,
    expect_weight,
    weight_trend,
)
from tests.factories import NOW


def series(kilos: list[float], step_days: int = 30) -> list[WeightPoint]:
    start = NOW - timedelta(days=step_days * (len(kilos) - 1))
    return [
        WeightPoint(measured_at=start + timedelta(days=step_days * i), kg=kg) for i, kg in enumerate(kilos)
    ]


def test_theil_sen_recovers_a_line_despite_an_outlier() -> None:
    xs = [0.0, 1.0, 2.0, 3.0, 4.0, 5.0]
    ys = [1.0, 3.0, 5.0, 70.0, 9.0, 11.0]
    line = theil_sen(xs, ys)
    assert line.slope == pytest.approx(2.0)
    assert line.intercept == pytest.approx(1.0)
    assert line.at(10) == pytest.approx(21.0)


def test_theil_sen_handles_single_point_and_equal_x() -> None:
    assert theil_sen([3.0], [5.0]).slope == 0.0
    assert theil_sen([1.0, 1.0], [2.0, 4.0]).intercept == pytest.approx(3.0)


def test_theil_sen_rejects_bad_input() -> None:
    with pytest.raises(ValueError, match="length"):
        theil_sen([1.0], [1.0, 2.0])
    with pytest.raises(ValueError, match="one point"):
        theil_sen([], [])


@pytest.mark.parametrize(
    ("pct", "verdict"),
    [(0.0, "stable"), (0.99, "stable"), (1.0, "gaining"), (-1.5, "losing"), (-0.5, "stable")],
)
def test_verdict_thresholds(pct: float, verdict: str) -> None:
    assert classify_verdict(pct) == verdict


def test_stable_weight_has_no_anomaly() -> None:
    trend = weight_trend(series([30.0, 30.1, 29.9, 30.0, 30.05]))
    assert trend.verdict == "stable"
    assert trend.expectation is not None
    assert trend.expectation.anomaly is False
    assert trend.slope_kg_per_month is not None
    assert abs(trend.slope_kg_per_month) < 0.1


def test_gaining_weight_trend_and_projection() -> None:
    trend = weight_trend(series([20.0, 21.0, 22.0, 23.0, 24.0]))
    assert trend.verdict == "gaining"
    assert trend.slope_kg_per_month == pytest.approx(1.0146, abs=1e-3)
    assert trend.last is not None
    assert trend.last.kg == 24.0
    assert len(trend.projection) == 7
    assert trend.projection[0].measured_at == trend.last.measured_at
    assert trend.projection[-1].measured_at == trend.last.measured_at + timedelta(days=90)
    assert trend.projection[-1].kg == pytest.approx(24.0 + 3.0, abs=0.05)


def test_losing_weight_verdict() -> None:
    assert weight_trend(series([10.0, 9.6, 9.2, 8.8])).verdict == "losing"


def test_sudden_jump_is_an_anomaly_against_the_prior_trend() -> None:
    trend = weight_trend(series([32.0, 32.3, 32.5, 32.6, 35.5]))
    assert trend.expectation is not None
    assert trend.expectation.anomaly is True
    assert trend.expectation.expected_kg == pytest.approx(32.85, abs=0.1)
    assert trend.expectation.delta_pct == pytest.approx(8.07, abs=0.05)


def test_anomaly_needs_both_percentage_and_kilograms() -> None:
    small_pet = series([1.0, 1.0, 1.0, 1.0])
    latest = WeightPoint(measured_at=small_pet[-1].measured_at + timedelta(days=30), kg=1.2)
    expectation = expect_weight(small_pet, latest)
    assert expectation is not None
    assert expectation.delta_pct == pytest.approx(20.0)
    assert expectation.anomaly is False
    strict = expect_weight(small_pet, latest, AnomalyThresholds(min_delta_pct=5, min_delta_kg=0.1))
    assert strict is not None
    assert strict.anomaly is True


def test_expectation_ignores_later_points_and_needs_three_prior() -> None:
    points = series([10.0, 10.0, 10.0, 50.0])
    middle = points[1]
    assert expect_weight(points, middle) is None
    latest = WeightPoint(measured_at=points[2].measured_at + timedelta(days=1), kg=10.0)
    expectation = expect_weight(points, latest)
    assert expectation is not None
    assert expectation.expected_kg == pytest.approx(10.0)


def test_empty_and_single_point_trends() -> None:
    empty = weight_trend([])
    assert empty.last is None
    assert empty.verdict is None
    single = weight_trend(series([12.0]))
    assert single.last is not None
    assert single.verdict is None
    assert single.projection == ()


def test_input_order_does_not_matter() -> None:
    points = series([20.0, 21.0, 22.0, 23.0])
    assert weight_trend(list(reversed(points))) == weight_trend(points)
