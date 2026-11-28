from datetime import UTC, date, datetime, timedelta

from insights.analytics.local_time import local_date, zone
from insights.analytics.no_show_stats import lead_bucket_label, no_show_stats, previous_months
from tests.factories import appointment

TODAY = date(2026, 10, 31)


def test_rates_by_weekday_lead_time_and_month() -> None:
    monday = datetime(2026, 10, 26, 9, 0, tzinfo=UTC)
    rows = [
        appointment(starts_at=monday, booked_at=monday - timedelta(hours=5), status="no_show"),
        appointment(starts_at=monday, booked_at=monday - timedelta(days=40), status="completed"),
        appointment(
            starts_at=monday - timedelta(days=60), booked_at=monday - timedelta(days=65), status="completed"
        ),
        appointment(starts_at=monday, status="cancelled"),
        appointment(starts_at=monday + timedelta(days=10), status="confirmed"),
    ]
    stats = no_show_stats(rows, "Europe/Berlin", TODAY)
    assert stats.overall.finished == 3
    assert stats.overall.no_shows == 1
    assert stats.overall.rate == round(1 / 3, 4)
    monday_bucket = stats.by_weekday[0]
    assert (monday_bucket.label, monday_bucket.finished, monday_bucket.no_shows) == ("Mon", 2, 1)
    assert stats.by_weekday[1].rate is None
    lead = {bucket.label: bucket for bucket in stats.by_lead_time}
    assert lead["0-1 days"].no_shows == 1
    assert lead["31+ days"].finished == 1
    assert lead["2-7 days"].finished == 1
    assert len(stats.by_month) == 12
    assert stats.by_month[-1].label == "2026-10"
    assert stats.by_month[-1].finished == 2
    assert stats.by_month[-3].label == "2026-08"
    assert stats.by_month[-3].finished == 1
    recent = no_show_stats(rows, "Europe/Berlin", TODAY, (monday.date() - timedelta(days=7), monday.date()))
    assert recent.overall.finished == 2
    assert recent.by_month[-3].finished == 1


def test_lead_bucket_edges() -> None:
    assert [lead_bucket_label(days) for days in (0, 1, 2, 7, 8, 30, 31, 400)] == [
        "0-1 days",
        "0-1 days",
        "2-7 days",
        "2-7 days",
        "8-30 days",
        "8-30 days",
        "31+ days",
        "31+ days",
    ]
    assert lead_bucket_label(-3) == "31+ days"


def test_previous_months_cross_the_year() -> None:
    assert previous_months(date(2026, 2, 10), 4) == ["2025-11", "2025-12", "2026-01", "2026-02"]


def test_local_date_and_unknown_zone_falls_back_to_utc() -> None:
    late = datetime(2026, 10, 31, 23, 30, tzinfo=UTC)
    assert local_date(late, "Europe/Berlin") == date(2026, 11, 1)
    assert local_date(late, "Not/AZone") == date(2026, 10, 31)
    assert str(zone("")) == "UTC"
