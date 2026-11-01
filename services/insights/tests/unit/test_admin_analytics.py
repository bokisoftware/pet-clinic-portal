from datetime import date, timedelta
from uuid import UUID

from insights.analytics.retention import LAPSED_SHOWN, retention
from insights.analytics.weekly_anomalies import (
    WEEKS_SHOWN,
    robust_score,
    week_of,
    weekly_counts,
    weekly_report,
)
from insights.projection.records import AppointmentRecord
from tests.factories import NOW, appointment

OWNER_A = UUID("0e000000-0000-4000-8000-0000000000a1")
OWNER_B = UUID("0e000000-0000-4000-8000-0000000000b1")
OWNER_C = UUID("0e000000-0000-4000-8000-0000000000c1")
OWNER_D = UUID("0e000000-0000-4000-8000-0000000000d1")
PET = UUID("0d000000-0000-4000-8000-000000000001")


def test_retention_sorts_owners_into_active_lapsed_and_gone() -> None:
    rows = [
        appointment(owner_user_id=OWNER_A, status="completed", starts_at=NOW - timedelta(days=30)),
        appointment(
            owner_user_id=OWNER_B, status="completed", starts_at=NOW - timedelta(days=500), pet_id=PET
        ),
        appointment(
            owner_user_id=OWNER_B, status="completed", starts_at=NOW - timedelta(days=600), pet_id=PET
        ),
        appointment(owner_user_id=OWNER_C, status="completed", starts_at=NOW - timedelta(days=400)),
        appointment(owner_user_id=OWNER_C, status="confirmed", starts_at=NOW + timedelta(days=5)),
        appointment(owner_user_id=OWNER_D, status="completed", starts_at=NOW - timedelta(days=900)),
        appointment(owner_user_id=OWNER_D, status="no_show", starts_at=NOW - timedelta(days=10)),
    ]
    result = retention(rows, NOW)
    assert result.active_clients == 2
    assert result.lapsed_clients == 1
    assert result.lapsed_rate == round(1 / 3, 4)
    assert [(client.owner_user_id, client.pet_ids, client.visits) for client in result.lapsed] == [
        (OWNER_B, (PET,), 2)
    ]
    assert result.lapsed[0].last_visit_at == NOW - timedelta(days=500)


def test_retention_caps_the_list_and_handles_no_clients() -> None:
    rows = [
        appointment(
            owner_user_id=UUID(int=index + 1), status="completed", starts_at=NOW - timedelta(days=400 + index)
        )
        for index in range(LAPSED_SHOWN + 5)
    ]
    result = retention(rows, NOW)
    assert result.lapsed_clients == LAPSED_SHOWN + 5
    assert len(result.lapsed) == LAPSED_SHOWN
    assert result.lapsed[0].last_visit_at == NOW - timedelta(days=400)
    empty = retention([], NOW)
    assert empty.lapsed_rate is None


def test_weekly_counts_cover_full_weeks_in_the_clinic_zone() -> None:
    today = date(2026, 10, 31)
    last_full = week_of(today) - timedelta(days=7)
    in_last_week = NOW - timedelta(days=7)
    rows = [
        appointment(status="completed", starts_at=in_last_week, booked_at=in_last_week - timedelta(days=1)),
        appointment(status="no_show", starts_at=in_last_week),
        appointment(status="cancelled", starts_at=in_last_week),
        appointment(status="completed", starts_at=NOW - timedelta(days=400)),
    ]
    weeks = weekly_counts(rows, "Europe/Berlin", today)
    assert len(weeks) == WEEKS_SHOWN
    assert weeks[-1].week_start == last_full
    assert (weeks[-1].visits, weeks[-1].no_shows, weeks[-1].cancellations) == (2, 1, 1)
    assert weeks[-1].bookings == 3


def test_weekly_report_flags_an_unusual_last_week_both_ways() -> None:
    today = date(2026, 10, 31)
    last_full = week_of(today) - timedelta(days=7)
    rows: list[AppointmentRecord] = []
    for offset in range(1, 13):
        start = NOW - timedelta(days=7 * offset + 7)
        rows.extend(
            appointment(status="completed", starts_at=start + timedelta(hours=hour)) for hour in range(10)
        )
    rows.extend(
        appointment(status="no_show", starts_at=NOW - timedelta(days=7, hours=hour)) for hour in range(8)
    )
    report = weekly_report(rows, "Europe/Berlin", today)
    by_metric = {finding.metric: finding for finding in report.findings}
    assert by_metric["no_shows"].direction == "up"
    assert by_metric["no_shows"].week_start == last_full
    assert "cancellations" not in by_metric


def test_robust_score_never_divides_by_zero() -> None:
    expected, score = robust_score(5, [2] * 12)
    assert expected == 2
    assert score == 3.0
