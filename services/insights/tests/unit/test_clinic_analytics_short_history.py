from datetime import date

from insights.clinics.weekly_anomalies import weekly_report


def test_no_findings_without_appointments() -> None:
    report = weekly_report([], "UTC", date(2026, 10, 31))
    assert report.findings == ()
    assert all(week.bookings == 0 for week in report.weeks)
