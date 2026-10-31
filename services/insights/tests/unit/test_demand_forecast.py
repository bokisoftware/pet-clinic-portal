from datetime import date, timedelta

import pytest

from insights.analytics.demand_forecast import (
    backtest_residuals,
    estimate_day,
    forecast_demand,
    interval_offsets,
    same_weekday_history,
    weekday_averages,
)

TODAY = date(2026, 10, 31)


def weekly_pattern(weeks: int, per_weekday: tuple[int, ...]) -> dict[date, int]:
    start = TODAY - timedelta(days=weeks * 7)
    return {
        start + timedelta(days=i): per_weekday[(start + timedelta(days=i)).weekday()]
        for i in range(weeks * 7)
    }


def test_same_weekday_history_never_uses_today_or_later() -> None:
    counts = weekly_pattern(10, (1, 2, 3, 4, 5, 6, 7))
    target = TODAY + timedelta(days=7)
    history = same_weekday_history(counts, target, TODAY, min(counts), 8)
    assert len(history) == 8
    assert history[0] == counts[TODAY - timedelta(days=7)]


def test_perfect_weekly_pattern_is_forecast_exactly_with_zero_width_interval() -> None:
    pattern = (10, 12, 11, 9, 14, 3, 0)
    counts = weekly_pattern(16, pattern)
    forecast = forecast_demand(counts, {TODAY + timedelta(days=1): 4}, TODAY)
    assert len(forecast.days) == 28
    first = forecast.days[0]
    assert first.day == TODAY + timedelta(days=1)
    assert first.expected == pattern[first.day.weekday()]
    assert first.lower == first.upper == first.expected
    assert first.booked == 4
    assert forecast.days[1].booked == 0
    assert [item.average for item in forecast.weekday_averages] == [float(v) for v in pattern]
    assert len(forecast.actuals) == 56
    assert forecast.actuals[-1].day == TODAY - timedelta(days=1)
    assert forecast.residual_count == 56


def test_blend_of_last_week_and_eight_week_mean() -> None:
    counts = weekly_pattern(8, (4, 4, 4, 4, 4, 4, 4))
    last_monday = max(day for day in counts if day.weekday() == 0)
    counts[last_monday] = 12
    target = last_monday + timedelta(days=7)
    assert estimate_day(counts, target, TODAY, min(counts)) == pytest.approx(
        0.5 * 12 + 0.5 * (4 * 7 + 12) / 8
    )


def test_noisy_history_gives_an_interval_that_contains_the_point() -> None:
    counts = weekly_pattern(12, (8, 8, 8, 8, 8, 2, 0))
    for index, past_day in enumerate(sorted(counts)):
        counts[past_day] = max(0, counts[past_day] + (index * 7) % 5 - 2)
    forecast = forecast_demand(counts, {}, TODAY)
    for future in forecast.days:
        assert future.lower <= future.expected <= future.upper
        assert future.lower >= 0
    assert any(future.upper > future.lower for future in forecast.days)


def test_biased_residuals_still_bracket_the_point() -> None:
    counts = weekly_pattern(4, (5, 5, 5, 5, 5, 5, 5))
    for day in [day for day in counts if day > TODAY - timedelta(days=14)]:
        counts[day] = 9
    forecast = forecast_demand(counts, {}, TODAY)
    assert all(day.lower <= day.expected <= day.upper for day in forecast.days)


def test_short_history_ignores_days_before_the_first_appointment() -> None:
    counts = {TODAY - timedelta(days=3): 5}
    forecast = forecast_demand(counts, {}, TODAY)
    same_weekday = [
        day for day in forecast.days if day.day.weekday() == (TODAY - timedelta(days=3)).weekday()
    ]
    assert all(day.expected == 5 for day in same_weekday)
    other = [day for day in forecast.days if day.day.weekday() != (TODAY - timedelta(days=3)).weekday()]
    assert all(day.expected == 0 for day in other)


def test_empty_history() -> None:
    forecast = forecast_demand({}, {}, TODAY)
    assert all(day.expected == 0 and day.upper == 0 for day in forecast.days)
    assert forecast.residual_count == 0
    assert interval_offsets([]) == (0.0, 0.0)
    assert backtest_residuals({}, TODAY, TODAY) == []
    assert all(item.average == 0 for item in weekday_averages({}, TODAY, TODAY))


def test_interval_offsets_are_residual_quantiles() -> None:
    low, high = interval_offsets([float(v) for v in range(-5, 6)])
    assert low == pytest.approx(-4.0)
    assert high == pytest.approx(4.0)
