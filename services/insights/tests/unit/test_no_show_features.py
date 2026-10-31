from dataclasses import replace
from datetime import UTC, date, datetime, timedelta
from uuid import UUID, uuid4

import pytest

from insights.analytics.no_show_features import (
    FEATURE_NAMES,
    GLOBAL_NO_SHOW_PRIOR,
    OwnerPrior,
    as_of,
    as_of_booking,
    feature_matrix,
    feature_vector,
    owner_priors,
    pet_age_years,
)
from insights.events.types import AppointmentStatus
from insights.projection.records import AppointmentRecord
from tests.factories import NOW, OWNER_USER_ID, appointment


def column(name: str) -> int:
    return FEATURE_NAMES.index(name)


def finished(
    starts_at: datetime, status: AppointmentStatus, owner: UUID = OWNER_USER_ID
) -> AppointmentRecord:
    record = appointment(starts_at=starts_at, status=status, owner_user_id=owner)
    return replace(record, status_time=record.ends_at)


def test_training_history_is_as_of_booking() -> None:
    first = finished(NOW - timedelta(days=30), "no_show")
    second = finished(NOW - timedelta(days=20), "completed")
    cancelled = finished(NOW - timedelta(days=15), "cancelled")
    target = replace(finished(NOW - timedelta(days=10), "no_show"), booked_at=NOW - timedelta(days=25))
    priors = owner_priors([target, cancelled, second, first], as_of_booking)
    assert priors[target.appointment_id] == OwnerPrior(visits=1, no_shows=1)
    assert priors[first.appointment_id] == OwnerPrior(visits=0, no_shows=0)


def test_outcomes_resolved_after_booking_do_not_leak_into_training() -> None:
    target = replace(finished(NOW - timedelta(days=5), "completed"), booked_at=NOW - timedelta(days=40))
    between = [finished(NOW - timedelta(days=30 - i), "no_show") for i in range(4)]
    future = [finished(NOW + timedelta(days=i), "no_show") for i in range(1, 4)]
    earlier = [finished(NOW - timedelta(days=60 - i), "completed") for i in range(3)]
    baseline = owner_priors([*earlier, target], as_of_booking)[target.appointment_id]
    leaky_inputs = owner_priors(
        [*earlier, *between, replace(target, status="no_show"), *future], as_of_booking
    )
    assert leaky_inputs[target.appointment_id] == baseline == OwnerPrior(visits=3, no_shows=0)


def test_late_status_update_counts_only_from_when_it_was_known() -> None:
    old = replace(finished(NOW - timedelta(days=30), "no_show"), status_time=NOW - timedelta(days=2))
    target = replace(finished(NOW - timedelta(days=1), "completed"), booked_at=NOW - timedelta(days=10))
    assert owner_priors([old, target], as_of_booking)[target.appointment_id].visits == 0
    assert owner_priors([old, target], as_of(NOW))[target.appointment_id].visits == 1


def test_serving_history_is_as_of_now_and_excludes_the_target_itself() -> None:
    past = [finished(NOW - timedelta(days=10 + i), "no_show") for i in range(2)]
    upcoming = appointment(starts_at=NOW + timedelta(days=3), booked_at=NOW - timedelta(days=30))
    priors = owner_priors([*past, upcoming], as_of(NOW))
    assert priors[upcoming.appointment_id] == OwnerPrior(visits=2, no_shows=2)
    own = finished(NOW - timedelta(days=1), "no_show")
    assert owner_priors([own], as_of(NOW))[own.appointment_id] == OwnerPrior(visits=0, no_shows=0)


def test_owners_are_independent() -> None:
    a = finished(NOW - timedelta(days=3), "no_show")
    b = appointment(starts_at=NOW, owner_user_id=uuid4())
    assert owner_priors([a, b], as_of(NOW))[b.appointment_id].visits == 0


def test_outcome_known_at_falls_back_to_end_time() -> None:
    record = appointment(status="completed")
    assert record.outcome_known_at == record.ends_at
    assert (
        replace(record, status_time=record.starts_at - timedelta(days=1)).outcome_known_at == record.starts_at
    )


def test_smoothed_rate_starts_at_global_prior() -> None:
    assert OwnerPrior(0, 0).smoothed_rate == pytest.approx(GLOBAL_NO_SHOW_PRIOR)
    assert OwnerPrior(2, 2).smoothed_rate == pytest.approx((2 + 0.16) / 4)


def test_feature_vector_uses_clinic_local_time() -> None:
    starts = datetime(2026, 10, 30, 23, 30, tzinfo=UTC)
    record = appointment(starts_at=starts, booked_at=starts - timedelta(days=3, hours=12))
    vector = feature_vector(record, OwnerPrior(4, 1))
    assert len(vector) == len(FEATURE_NAMES)
    assert vector[column("lead_time_days")] == pytest.approx(3.5)
    assert vector[column("hour_of_day")] == pytest.approx(0.5)
    assert vector[column("weekday_sat")] == 1.0
    assert sum(vector[column("weekday_mon") : column("weekday_sun") + 1]) == 1.0
    assert vector[column("owner_prior_visits")] == 4.0
    assert vector[column("species_dog")] == 1.0
    assert vector[column("reason_length")] == len("Annual check-up")
    assert vector[column("pet_age_unknown")] == 0.0


def test_unknown_birth_date_and_urgency_levels() -> None:
    record = replace(appointment(), pet_birth_date=None, urgency="urgent")
    vector = feature_vector(record, OwnerPrior(0, 0))
    assert vector[column("pet_age_years")] == 0.0
    assert vector[column("pet_age_unknown")] == 1.0
    assert vector[column("urgency")] == 2.0
    assert pet_age_years(date(2024, 10, 31), NOW) == pytest.approx(2.0, abs=0.01)
    assert pet_age_years(None, NOW) is None


def test_negative_lead_time_is_clamped() -> None:
    record = appointment(starts_at=NOW, booked_at=NOW + timedelta(hours=1))
    assert feature_vector(record, OwnerPrior(0, 0))[column("lead_time_days")] == 0.0


def test_feature_matrix_shapes() -> None:
    assert feature_matrix([], {}).shape == (0, len(FEATURE_NAMES))
    rows = [appointment(), appointment()]
    assert feature_matrix(rows, {}).shape == (2, len(FEATURE_NAMES))
