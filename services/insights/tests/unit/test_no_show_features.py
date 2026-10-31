from dataclasses import replace
from datetime import UTC, date, datetime, timedelta

import pytest

from insights.analytics.no_show_features import (
    FEATURE_NAMES,
    GLOBAL_NO_SHOW_PRIOR,
    OwnerPrior,
    feature_matrix,
    feature_vector,
    owner_priors,
    pet_age_years,
)
from tests.factories import NOW, appointment


def column(name: str) -> int:
    return FEATURE_NAMES.index(name)


def test_owner_prior_uses_only_earlier_finished_appointments() -> None:
    first = appointment(starts_at=NOW - timedelta(days=30), status="no_show")
    second = appointment(starts_at=NOW - timedelta(days=20), status="completed")
    cancelled = appointment(starts_at=NOW - timedelta(days=15), status="cancelled")
    target = appointment(starts_at=NOW - timedelta(days=10), status="no_show")
    later = appointment(starts_at=NOW - timedelta(days=5), status="no_show")
    priors = owner_priors([later, target, cancelled, second, first])
    assert priors[first.appointment_id] == OwnerPrior(visits=0, no_shows=0)
    assert priors[second.appointment_id] == OwnerPrior(visits=1, no_shows=1)
    assert priors[target.appointment_id] == OwnerPrior(visits=2, no_shows=1)
    assert priors[later.appointment_id] == OwnerPrior(visits=3, no_shows=2)


def test_owner_prior_has_no_leakage_from_own_or_future_outcomes() -> None:
    history = [appointment(starts_at=NOW - timedelta(days=60 - i), status="completed") for i in range(3)]
    target = appointment(starts_at=NOW - timedelta(days=30), status="completed")
    future = [appointment(starts_at=NOW + timedelta(days=i), status="no_show") for i in range(1, 4)]
    baseline = owner_priors([*history, target])[target.appointment_id]
    flipped = replace(target, status="no_show")
    with_future = owner_priors([*history, flipped, *future])[target.appointment_id]
    assert with_future == baseline
    assert baseline == OwnerPrior(visits=3, no_shows=0)


def test_simultaneous_appointments_do_not_see_each_other() -> None:
    a = appointment(starts_at=NOW, status="no_show")
    b = appointment(starts_at=NOW, status="no_show")
    priors = owner_priors([a, b])
    assert priors[a.appointment_id].visits == 0
    assert priors[b.appointment_id].visits == 0


def test_owners_are_independent() -> None:
    from uuid import uuid4

    a = appointment(starts_at=NOW - timedelta(days=3), status="no_show")
    b = appointment(starts_at=NOW, owner_user_id=uuid4())
    assert owner_priors([a, b])[b.appointment_id].visits == 0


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
