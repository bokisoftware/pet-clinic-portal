# 0025. Telemetry: OpenTelemetry, Tempo, Loki, Prometheus and Grafana

Date: 2026-11-01

## Status

Accepted. The api, billing, insights and documents are instrumented; error tracking with GlitchTip
is set up as described in the README.

## Context

A reviewer should be able to follow one request from the browser through the api, the outbox and
Kafka into billing and insights. The demo runs on one small machine, so the stack must fit in about
1 to 2 GB and keep no personal data.

## Decision

- **OpenTelemetry everywhere, one collector.** Services send OTLP to an OpenTelemetry Collector,
  which forwards traces to Tempo, logs to Loki and metrics to a Prometheus scrape endpoint. Grafana
  reads all three, with datasources and the "demo health, events and AI" dashboard provisioned from
  `deploy/telemetry`. `TELEMETRY=1` adds the stack to compose; Grafana binds to 127.0.0.1 only.
- **The api** loads `dist/telemetry.js` with `--import`. It does nothing unless
  `OTEL_EXPORTER_OTLP_ENDPOINT` is set; then it starts the Node SDK with HTTP, Fastify, pg and pino
  instrumentation, log export, and three gauges of its own: outbox backlog, AI calls today and AI
  spend today.
- **Trace context across the outbox.** Domain events are written by database triggers, which cannot
  see the request's span. The pg instrumentation's SQL commenter appends `traceparent='…'` to each
  statement; the trigger reads it back with `current_query()` and stores it in
  `outbox_events.traceparent`. The relay sends it as a Kafka `traceparent` header, and consumers
  start their span as a child of it. The CloudEvents envelope stays unchanged, because the Python
  consumers reject unknown envelope fields.
- **Privacy.** The collector deletes client address attributes; request logs carry a salted hash
  of the network instead of the IP (ADR 0023); Tempo and Loki keep 72 hours, Prometheus 3 days.

## Consequences

- Queries carry a short comment; Postgres ignores it.
- Next: the .NET and Python SDKs in billing, insights and documents with the same header, their own
  outboxes carrying `traceparent` back to the api, GlitchTip for errors, and alerts on the global AI
  budget.
