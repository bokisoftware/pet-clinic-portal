from collections import defaultdict
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Final, Literal
from uuid import UUID

import numpy as np
from numpy.typing import NDArray
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from insights.no_show_model.features import (
    FEATURE_NAMES,
    GLOBAL_NO_SHOW_PRIOR,
    HistoryCutoff,
    as_of_booking,
    feature_matrix,
    owner_priors,
)
from insights.projection.records import AppointmentRecord

type RiskLevel = Literal["low", "medium", "high"]


MIN_TRAINING_ROWS: Final = 200


HOLDOUT_FRACTION: Final = 0.2


RANDOM_STATE: Final = 0


CLINIC_PRIOR_WEIGHT: Final = 20.0


MEDIUM_RISK_FROM: Final = 0.2


HIGH_RISK_FROM: Final = 0.35


TOP_FACTOR_COUNT: Final = 3


BOTH_CLASSES: Final = 2


@dataclass(frozen=True, slots=True)
class ModelMetadata:
    trained_at: datetime
    rows: int
    holdout_rows: int
    auc: float | None
    positive_rate: float
    features: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class FactorContribution:
    feature: str
    contribution: float


@dataclass(frozen=True, slots=True)
class TrainedModel:
    metadata: ModelMetadata
    mean: NDArray[np.float64]
    scale: NDArray[np.float64]
    coefficients: NDArray[np.float64]
    intercept: float

    def standardise(self, matrix: NDArray[np.float64]) -> NDArray[np.float64]:
        return (matrix - self.mean) / self.scale

    def predict(self, matrix: NDArray[np.float64]) -> NDArray[np.float64]:
        logits = self.standardise(matrix) @ self.coefficients + self.intercept
        return np.asarray(1.0 / (1.0 + np.exp(-logits)), dtype=np.float64)

    def top_factors(
        self, vector: NDArray[np.float64], count: int = TOP_FACTOR_COUNT
    ) -> list[FactorContribution]:
        contributions = self.standardise(vector.reshape(1, -1))[0] * self.coefficients
        order = np.argsort(-np.abs(contributions), kind="stable")[:count]
        return [
            FactorContribution(
                feature=self.metadata.features[index], contribution=round(float(contributions[index]), 4)
            )
            for index in order
        ]


@dataclass(frozen=True, slots=True)
class InsufficientData:
    reason: str
    rows: int


def labelled_rows(appointments: Sequence[AppointmentRecord]) -> list[AppointmentRecord]:
    return sorted((row for row in appointments if row.is_finished), key=lambda row: row.starts_at)


def fit_pipeline(matrix: NDArray[np.float64], labels: NDArray[np.int_]) -> Pipeline:
    pipeline = Pipeline(
        [
            ("scale", StandardScaler()),
            ("classify", LogisticRegression(random_state=RANDOM_STATE, max_iter=2000, C=1.0)),
        ]
    )
    pipeline.fit(matrix, labels)
    return pipeline


def holdout_auc(matrix: NDArray[np.float64], labels: NDArray[np.int_]) -> tuple[float | None, int]:
    split = int(len(labels) * (1 - HOLDOUT_FRACTION))
    train_labels, test_labels = labels[:split], labels[split:]
    if len(set(train_labels.tolist())) < BOTH_CLASSES or len(set(test_labels.tolist())) < BOTH_CLASSES:
        return None, len(test_labels)
    pipeline = fit_pipeline(matrix[:split], train_labels)
    scores = pipeline.predict_proba(matrix[split:])[:, 1]
    return round(float(roc_auc_score(test_labels, scores)), 4), len(test_labels)


def train_no_show_model(
    appointments: Sequence[AppointmentRecord],
    trained_at: datetime,
    history_cutoff: HistoryCutoff = as_of_booking,
) -> TrainedModel | InsufficientData:
    rows = labelled_rows(appointments)
    if len(rows) < MIN_TRAINING_ROWS:
        return InsufficientData(reason=f"needs {MIN_TRAINING_ROWS} finished appointments", rows=len(rows))
    labels = np.asarray([int(row.is_no_show) for row in rows], dtype=np.int_)
    if labels.min() == labels.max():
        return InsufficientData(reason="needs both completed and no-show appointments", rows=len(rows))
    matrix = feature_matrix(rows, owner_priors(appointments, history_cutoff))
    auc, holdout_rows = holdout_auc(matrix, labels)
    pipeline = fit_pipeline(matrix, labels)
    scaler: StandardScaler = pipeline.named_steps["scale"]
    classifier: LogisticRegression = pipeline.named_steps["classify"]
    return TrainedModel(
        metadata=ModelMetadata(
            trained_at=trained_at,
            rows=len(rows),
            holdout_rows=holdout_rows,
            auc=auc,
            positive_rate=round(float(labels.mean()), 4),
            features=FEATURE_NAMES,
        ),
        mean=np.asarray(scaler.mean_, dtype=np.float64),
        scale=np.asarray(scaler.scale_, dtype=np.float64),
        coefficients=np.asarray(classifier.coef_[0], dtype=np.float64),
        intercept=float(classifier.intercept_[0]),
    )


def clinic_base_rates(appointments: Iterable[AppointmentRecord]) -> dict[UUID, float]:
    finished: dict[UUID, int] = defaultdict(int)
    no_shows: dict[UUID, int] = defaultdict(int)
    for row in appointments:
        if row.is_finished:
            finished[row.clinic_id] += 1
            no_shows[row.clinic_id] += int(row.is_no_show)
    return {
        clinic: (no_shows[clinic] + GLOBAL_NO_SHOW_PRIOR * CLINIC_PRIOR_WEIGHT)
        / (count + CLINIC_PRIOR_WEIGHT)
        for clinic, count in finished.items()
    }


def risk_level(probability: float) -> RiskLevel:
    if probability >= HIGH_RISK_FROM:
        return "high"
    if probability >= MEDIUM_RISK_FROM:
        return "medium"
    return "low"
