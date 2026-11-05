# petportal-service

Python 3.12 library with the code insights and documents share. Each service installs it as an editable uv path dependency:

```toml
[project]
dependencies = ["petportal-service", ...]

[tool.uv.sources]
petportal-service = { path = "../libraries/petportal-service", editable = true }
```

## Modules

| Module | What it holds |
|---|---|
| `petportal_service.errors` | `ApiError`, the `ProblemDetails` and `FieldError` models every service sends as `application/problem+json`, exception handlers, `error_responses()` for OpenAPI |
| `petportal_service.json_schema` | schema hooks: optional fields left out instead of null, components without titles, so the documents merge with the other services' |
| `petportal_service.auth` | HS256 JWT decoding into `Principal`, `require_roles()`, `service_token()`. The secret is read from `request.app.state.runtime.settings.jwt_secret` |
| `petportal_service.upload_limit` | ASGI middleware that rejects oversized uploads before the body is read |
| `petportal_service.logging_setup` | JSON logs on stdout, with `traceId` and `spanId` inside a span |
| `petportal_service.clock` | `Clock` type and `system_clock` |
| `petportal_service.envelope` | the CloudEvents envelope model (unknown fields are rejected) |
| `petportal_service.database` | create the database if missing, run Alembic migrations, `Database` with a retrying bootstrap and a health check |
| `petportal_service.kafka_consumer` | the consumer loop: manual commits, reconnect with backoff, `ConsumerStatus` for `/health`, one consumer span per message |
| `petportal_service.app` | `service_app()` (logging, error handlers, telemetry, docs under the API prefix), OpenAPI export, `BackgroundTasks` |
| `petportal_service.telemetry` | OpenTelemetry setup and `traceparent` helpers |
| `petportal_service.telemetry_testing` | in-memory exporters for tests |

## Telemetry

`service_app()` calls `start_telemetry()`, which does nothing unless `OTEL_EXPORTER_OTLP_ENDPOINT`
is set. When it is, the process gets OTLP over HTTP exporters for traces, metrics (every 15 s) and
logs, and instruments FastAPI (not `/health`), httpx and psycopg. The service name is
`OTEL_SERVICE_NAME`, or the name the service passes when that is unset; `OTEL_RESOURCE_ATTRIBUTES`
and the other standard `OTEL_*` variables apply as usual.

Trace context crosses Kafka in a `traceparent` header (ADR 0025), never in the envelope:

- `KafkaProjectionConsumer` starts a consumer span named `<topic> process` as a child of the
  message's `traceparent` header (a new trace when it is missing or malformed) and counts handled
  messages by outcome in `petportal.kafka.consumed_messages`.
- `current_traceparent()` returns the current span's `traceparent` for an outbox row, and
  `traceparent_headers()` turns the stored value into Kafka headers for the relay.
- `internal_span(name)` starts a new trace for background work such as model training.

Tests call `in_memory_telemetry(name)` once; it installs in-memory exporters for the whole test
process, so spans, metrics and logs can be asserted without a collector.

## Develop and test

```sh
make install
make check
```

`make check` runs `ruff check`, `ruff format --check`, `mypy --strict` and pytest with coverage (at
least 90%). The database tests start Postgres with testcontainers, so Docker must be running;
`make test-unit` skips them. No comments or docstrings in Python files; a test enforces it.

A change here changes both services: run `make check` in `services/insights` and
`services/documents` too, and rebuild both images.
