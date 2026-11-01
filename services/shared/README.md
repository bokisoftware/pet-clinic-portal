# petportal-shared

Python 3.12 package with the code the Python services (insights, documents) used to copy between
each other. Each service installs it as an editable uv path dependency:

```toml
[project]
dependencies = ["petportal-shared", ...]

[tool.uv.sources]
petportal-shared = { path = "../shared", editable = true }
```

## Modules

| Module | What it holds |
|---|---|
| `petportal_shared.errors` | `ApiError`, the `{"error": {"code", "message"}}` body, exception handlers, `error_responses()` for OpenAPI |
| `petportal_shared.auth` | HS256 JWT decoding into `Principal`, `require_roles()`, `service_token()`. The secret is read from `request.app.state.runtime.settings.jwt_secret` |
| `petportal_shared.upload_limit` | ASGI middleware that rejects oversized uploads before the body is read |
| `petportal_shared.logging_setup` | JSON logs on stdout, with `traceId` and `spanId` inside a span |
| `petportal_shared.clock` | `Clock` type and `system_clock` |
| `petportal_shared.envelope` | the CloudEvents envelope model (unknown fields are rejected) |
| `petportal_shared.database` | create the database if missing, run Alembic migrations, `Database` with a retrying bootstrap and a health check |
| `petportal_shared.kafka_consumer` | the consumer loop: manual commits, reconnect with backoff, `ConsumerStatus` for `/health`, one consumer span per message |
| `petportal_shared.app` | `service_app()` (logging, error handlers, telemetry, docs under the API prefix), OpenAPI export, `BackgroundTasks` |
| `petportal_shared.telemetry` | OpenTelemetry setup and `traceparent` helpers |
| `petportal_shared.telemetry_testing` | in-memory exporters for tests |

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
