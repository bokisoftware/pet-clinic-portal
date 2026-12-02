# insights

Python 3.12 / FastAPI service for Pet Portal: no-show risk, weight trends, clinic demand forecasts
and records import from documents. It never reads the api's database. It builds its own projection
in its own Postgres database (`insights`) from Kafka and publishes insight events back to Kafka.
The projection keeps appointments, weights and a `clinics` row per clinic (name and time zone from
the newest appointment event); the clinic endpoints read the clinic from there.

## HTTP API

Served under `/api/insights` (the proxy forwards the prefix). OpenAPI: `/api/insights/openapi.json`,
docs: `/api/insights/docs`. Bearer JWT from the api (HS256, `JWT_SECRET`, claims `sub`, `role`,
optional `clinicId`, 30 s leeway). Errors are RFC 9457 problem details (`application/problem+json`), the same body every service sends.

| Method and path | Roles | Returns |
|---|---|---|
| `GET /health`, `GET /api/insights/health` | none | `status` ok / degraded (Kafka not connected) / down (database down, HTTP 503) |
| `GET /api/insights/appointments/risk?ids=a,b` | vet (own clinic), admin, service | `[{appointmentId, probability, level, topFactors}]`; unknown or other-clinic ids are omitted |
| `GET /api/insights/pets/{petId}/weight-trend` | owner of the pet, vet of its clinic, admin | history, Theil-Sen slope (kg and % per month), last and expected weight, anomaly flag, 90-day projection, verdict |
| `GET /api/insights/clinics/{clinicId}/forecast` | vet of the clinic, admin | next 28 days with 80% interval and already-booked counts, weekday averages, last 8 weeks of actuals |
| `GET /api/insights/clinics/{clinicId}/no-show-stats` | vet of the clinic, admin | rate overall, by weekday, by lead-time bucket, by month for 12 months |
| `GET /api/insights/clinics/{clinicId}/retention` | vet of the clinic, admin, service | active clients (seen in the last year), lapsed clients (seen 1-2 years ago, nothing booked) and the lapsed rate |
| `GET /api/insights/clinics/{clinicId}/weekly-anomalies` | vet of the clinic, admin, service | bookings, visits, no-shows and cancellations per week in the clinic's time zone, and last week's unusual numbers |
| `GET /api/insights/model` | vet, admin | latest training run: time, rows, holdout AUC, positive rate, features |
| `POST /api/insights/records/extract` | vet | multipart `file` (PDF or text/plain, at most 5 MB) to `{records, dropped, sourceChars, truncated}` |

A pet or appointment outside the caller's reach is 404 (or omitted); a clinic outside the caller's
reach is 403; a role that cannot use the endpoint is 403.
A demo admin (admin token with a `demo` claim) reaches only the token's `clinicId`: another clinic is
404, other clinics' appointments are omitted.

## Events

Consumes `petportal.appointments` and `petportal.records` (group `insights`, from the earliest
offset). Each envelope id is stored in `processed_events` in the same transaction as its effect.
An appointment row only takes a newer event (envelope `time`, then status rank), so replays and
out-of-order delivery are safe. Unknown types, non-weight records and invalid payloads are skipped.

Publishes to `petportal.insights` (source `/petportal/insights`, key = subject), once per fact. The
event is written to `insight_outbox` in the same transaction as the projection change, with an id
derived from the fact and the current W3C `traceparent`, and a relay publishes it with backoff and
sends the stored `traceparent` as a Kafka header:

- `petportal.insight.weight_anomaly.v1` when a weight measured in the last 30 days is at least 7%
  and at least 0.3 kg away from the Theil-Sen line of the pet's earlier weights (three or more).
- `petportal.insight.no_show_risk.v1` for requested or confirmed appointments in the future with a
  probability of at least 0.35. Checked when the appointment changes and after every training run.

## No-show model

Logistic regression with standardisation, trained on completed versus no-show appointments
(cancelled are ignored) once there are 200 such rows with both outcomes. Features: lead time,
local hour and weekday, the owner's prior no-show rate and visit count from earlier appointments
only, pet age, species, urgency, reason length. AUC is measured on the latest 20% by start time.
Trains at start, then every `RETRAIN_INTERVAL_SECONDS` (every `UNTRAINED_RETRY_SECONDS` while
untrained). Until trained, the probability is the clinic's no-show rate shrunk towards 0.08.

## Configuration

| Variable | Default |
|---|---|
| `DATABASE_URL` | `postgresql+psycopg://pet_portal:pet_portal@db:5432/insights` (created if missing, migrated with Alembic at start) |
| `KAFKA_BROKERS` | `kafka:9092` |
| `KAFKA_ENABLED` | `true` |
| `KAFKA_GROUP_ID` | `insights` |
| `JWT_SECRET` | required |
| `AI_BASE_URL` | `http://llm:8080/v1` |
| `AI_CHAT_MODEL` | `chat` |
| `AI_API_KEY` | `local` |
| `AI_OPENROUTER` | `false` |
| `AI_REASONING_EFFORT` | `low` |
| `AI_TIMEOUT_SECONDS` | `60` |
| `PDF_EXTRACT_TIMEOUT_SECONDS` | `20` |
| `RETRAIN_INTERVAL_SECONDS` | `3600` |
| `UNTRAINED_RETRY_SECONDS` | `120` |
| `DATABASE_CONNECT_TIMEOUT_SECONDS` | `10` |
| `LOG_LEVEL` | `INFO` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset: telemetry off. Set (for example `http://otel-collector:4318`) to export traces, metrics and logs over OTLP HTTP |
| `OTEL_SERVICE_NAME` | `insights` |
| `OTEL_RESOURCE_ATTRIBUTES` | none; for example `deployment.environment=local` |

The service starts without its database or Kafka and keeps retrying both; `/health` reports the state.

## Telemetry

Off unless `OTEL_EXPORTER_OTLP_ENDPOINT` is set. Then the service traces incoming
requests (not `/health`), outbound httpx calls (the LLM) and psycopg queries, exports the HTTP and
Kafka metrics, and sends its logs with their trace ids; stdout JSON logs carry `traceId` and
`spanId` inside a span. Each Kafka message is handled in a consumer span that is a child of the
message's `traceparent` header, so an insight published because of an api event joins the api's
trace. Each training run starts its own trace. The setup lives in `petportal_service.telemetry`.

## Run

The image builds from `services/`, so the `petportal-service` library is in the context:

```sh
docker build -t pet-portal-insights:dev -f services/insights/Dockerfile services
docker run --rm -p 8000:8000 -e JWT_SECRET=... -e DATABASE_URL=... pet-portal-insights:dev
```

## Develop and test

Tooling runs in a local venv managed by uv (`.venv`, from `uv.lock`). Auth, errors, logging, the
upload limit, database bootstrap, the Kafka consumer loop and telemetry come from the `petportal-service` library
in `../libraries/petportal-service` (an editable uv path dependency). Integration tests start Postgres and Kafka
with testcontainers, so Docker must be running.

```sh
make install
make check
```

`make check` runs `ruff check`, `ruff format --check`, `mypy --strict` and pytest with coverage
(at least 85%). `make test-unit` skips the tests marked `integration`. Records import reads at most
`MAX_PROMPT_CHARS` (12000) characters from a PDF and sends the same number to the model; both come
from `records/constants.py`. Contract tests read the JSON
Schemas from `../../contracts/events`. After changing a route or a response model, run `make openapi`
to rewrite `openapi.json` through `src/insights/openapi_export.py` (a test fails while it is stale);
then `make contract` from the repo root exports it and regenerates the web client. Response models extend
`CamelModel` in `petportal_service.models`, so JSON fields are camelCase.

The package follows the layout of zhanymkanov/fastapi-best-practices: one package per feature
(`appointments`, `clinics`, `pets`, `no_show_model`, `records`), each with `router.py` (routes),
`schemas.py` (request and response models) and `service.py` (the use case), next to the modules
only that feature uses. `events/` publishes, `projection/` consumes, and `config.py`,
`models.py` (tables), `repository.py`, `dependencies.py` and `main.py` are shared.

## Retrieval evaluation

Scores the api assistant's knowledge citations: logs in as each case's owner, asks the question
for the named pet and finds the expected article title among the cited articles.

```sh
uv run python -m insights.eval retrieval --base-url http://localhost:7402 --cases src/insights/eval/retrieval_cases.yaml
```

Prints hit@1, hit@3, hit@5 and MRR and writes the per-case results to `--out`
(`retrieval-results.json` by default; `make eval-retrieval BASE_URL=http://localhost:7402` writes
`evals/results/retrieval.json`).
Each question counts against that owner's daily assistant limit.

## Why it is built this way

### Insights as a separate Python service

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

What follows from it:

- The model quality depends on the history replayed at seed time; on the demo data the holdout
  AUC is about 0.61, with owner history cut at booking time so later outcomes cannot inflate it, which the UI reflects by showing risk only as "likely no-show" above a
  threshold.
