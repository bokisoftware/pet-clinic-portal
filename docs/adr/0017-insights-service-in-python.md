# 0017. Insights as a separate Python service

Date: 2026-10-31

## Status

Accepted. Extended by ADR 0021 (lapsed clients and weekly anomalies). Amended by ADR 0022:
records import can use OpenRouter instead of the local model.

## Context

The predictive features (no-show risk, weight trends, demand forecasts) and document extraction
are best served by the Python data stack, and they need history the api does not keep in a
convenient shape.

## Decision

- `services/insights`: FastAPI, pydantic, SQLAlchemy with its own database `insights`, aiokafka,
  scikit-learn, pypdf.
- It never reads the api's database. It builds a projection of appointments and weights from the
  Kafka events and retrains hourly.
- No-show risk: logistic regression on lead time, hour and weekday in the clinic's time zone, the
  owner's earlier no-show rate and visit count (only from earlier appointments, so no leakage),
  pet age, species, urgency and reason length; validated on a time-based holdout and falling back
  to a shrunk clinic rate when there is not enough data.
- Weight trend: Theil–Sen slope with an anomaly flag and a 90-day projection.
- Demand forecast: seasonal-naive by weekday blended with an eight-week mean, with an 80% interval
  from the residuals.
- Records import: text from a PDF structured into records by the local model, dropping anything
  without a date that appears in the text.
- It publishes `insight.weight_anomaly` and `insight.no_show_risk`; the api turns them into
  notifications for the owner and the vet.
- ruff, mypy --strict, pytest with Testcontainers; a tokenizer test fails on comments and
  docstrings. It also holds the retrieval evaluation for the assistant (hit@k, MRR).

## Consequences

- The model quality depends on the history replayed at seed time; on the demo data the holdout
  AUC is about 0.61, with owner history cut at booking time so later outcomes cannot inflate it, which the UI reflects by showing risk only as "likely no-show" above a
  threshold.
