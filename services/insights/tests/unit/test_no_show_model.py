from dataclasses import replace
from datetime import timedelta
from uuid import uuid4

import numpy as np
import pytest

from insights.analytics.no_show_features import FEATURE_NAMES, GLOBAL_NO_SHOW_PRIOR, as_of_booking
from insights.analytics.no_show_model import (
    MIN_TRAINING_ROWS,
    InsufficientData,
    TrainedModel,
    clinic_base_rates,
    risk_level,
    train_no_show_model,
)
from insights.services.model_registry import ModelRegistry
from insights.services.risk import assess
from tests.factories import CLINIC_ID, NOW, OTHER_CLINIC_ID, appointment, drifting_history, synthetic_history


def trained(rows: int = 600) -> TrainedModel:
    model = train_no_show_model(synthetic_history(rows), NOW)
    assert isinstance(model, TrainedModel)
    return model


def test_training_is_deterministic_and_reports_metadata() -> None:
    first = trained()
    second = trained()
    assert np.array_equal(first.coefficients, second.coefficients)
    assert first.metadata.rows > MIN_TRAINING_ROWS
    assert first.metadata.holdout_rows == first.metadata.rows - int(first.metadata.rows * 0.8)
    assert first.metadata.auc is not None
    assert first.metadata.auc > 0.55
    assert 0.05 < first.metadata.positive_rate < 0.4
    assert first.metadata.features == FEATURE_NAMES
    assert first.metadata.trained_at == NOW


def test_model_learns_owner_history_and_lead_time() -> None:
    model = trained()
    owner = uuid4()
    reliable = [
        appointment(starts_at=NOW - timedelta(days=100 - i), status="completed", owner_user_id=owner)
        for i in range(6)
    ]
    flaky_owner = uuid4()
    flaky = [
        appointment(starts_at=NOW - timedelta(days=100 - i), status="no_show", owner_user_id=flaky_owner)
        for i in range(6)
    ]
    good = appointment(owner_user_id=owner, booked_at=NOW - timedelta(days=1))
    bad = appointment(
        owner_user_id=flaky_owner, starts_at=NOW + timedelta(days=60), booked_at=NOW - timedelta(days=5)
    )
    registry = ModelRegistry(model=model)
    scores = {
        row.appointment.appointment_id: row for row in assess([good, bad], reliable + flaky, registry, NOW)
    }
    assert scores[bad.appointment_id].probability > scores[good.appointment_id].probability
    assert scores[bad.appointment_id].source == "model"
    factors = scores[bad.appointment_id].top_factors
    assert len(factors) == 3
    assert factors[0].feature == "owner_prior_no_show_rate"
    assert abs(factors[0].contribution) >= abs(factors[1].contribution)


def holdout_auc_with(cutoff_name: str) -> float:
    cutoffs = {"start": lambda row: row.starts_at, "booking": as_of_booking}
    model = train_no_show_model(drifting_history(250), NOW, cutoffs[cutoff_name])
    assert isinstance(model, TrainedModel)
    assert model.metadata.auc is not None
    return model.metadata.auc


def test_history_as_of_booking_removes_the_leak_and_its_inflated_auc() -> None:
    leaky = holdout_auc_with("start")
    honest = holdout_auc_with("booking")
    print(f"holdout AUC with history up to the start: {leaky}, as of booking: {honest}")
    assert leaky > honest + 0.15


def test_too_few_rows_are_rejected() -> None:
    outcome = train_no_show_model(synthetic_history(150), NOW)
    assert isinstance(outcome, InsufficientData)
    assert "200" in outcome.reason


def test_single_class_is_rejected() -> None:
    rows = [replace(row, status="completed") for row in synthetic_history(300)]
    outcome = train_no_show_model(rows, NOW)
    assert isinstance(outcome, InsufficientData)
    assert "both" in outcome.reason


def test_auc_is_none_when_holdout_has_one_class() -> None:
    rows = synthetic_history(400)
    ordered = sorted(rows, key=lambda row: row.starts_at)
    cut = int(len([r for r in ordered if r.is_finished]) * 0.7)
    finished_seen = 0
    adjusted = []
    for row in ordered:
        if row.is_finished:
            finished_seen += 1
        adjusted.append(replace(row, status="completed") if row.is_finished and finished_seen > cut else row)
    model = train_no_show_model(adjusted, NOW)
    assert isinstance(model, TrainedModel)
    assert model.metadata.auc is None


def test_clinic_base_rates_are_shrunk_toward_global_prior() -> None:
    rows = [appointment(status="no_show") for _ in range(20)] + [
        appointment(status="completed") for _ in range(20)
    ]
    rows.append(appointment(status="cancelled", clinic_id=OTHER_CLINIC_ID))
    rates = clinic_base_rates(rows)
    assert rates[CLINIC_ID] == pytest.approx((20 + GLOBAL_NO_SHOW_PRIOR * 20) / 60)
    assert OTHER_CLINIC_ID not in rates
    registry = ModelRegistry(base_rates=rates)
    assert registry.base_rate(OTHER_CLINIC_ID) == GLOBAL_NO_SHOW_PRIOR


def test_fallback_assessment_uses_base_rate() -> None:
    registry = ModelRegistry(base_rates={CLINIC_ID: 0.4})
    [result] = assess([appointment()], [], registry, NOW)
    assert result.source == "base_rate"
    assert result.probability == 0.4
    assert result.level == "high"
    assert result.top_factors == []


@pytest.mark.parametrize(
    ("probability", "level"), [(0.0, "low"), (0.19, "low"), (0.2, "medium"), (0.35, "high")]
)
def test_risk_levels(probability: float, level: str) -> None:
    assert risk_level(probability) == level
