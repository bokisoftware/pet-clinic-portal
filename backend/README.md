# api

Node 24, Fastify 5, TypeBox, Drizzle on Postgres with pgvector, kafkajs, socket.io.

**Owns** clinics, users and roles, pets and their photos, appointments, medical records, messages
and their images, notifications, the medication list, clinic briefings, the knowledge base, the AI
assistant and agents, the demo sandboxes and the outbox that publishes every domain event to Kafka.

**Layers** (ADR 0003): `controllers/` (routes) with `schemas/` (TypeBox request and response
schemas) → `services/` (rules) → `domain/repositories/` (SQL) → `domain/schema/`. `common/` holds
auth, config, errors, password hashing (`password.ts`), the photo response with its ETag
(`photo-reply.ts`), the AI provider interface (`common/ai/`), realtime, Kafka and tracing. Wiring
is by hand in `src/app.ts` (ADR 0004); `src/telemetry.ts` starts OpenTelemetry when
`OTEL_EXPORTER_OTLP_ENDPOINT` is set (ADR 0025).

**Run alone:** `make up` starts the dev stack with the api in watch mode on port 3000
(`API_DEV_PORT`); it needs `backend/.env` (copy `backend/.env.example`). `make test` runs the unit
tests (`src/**/*.test.ts`), `make test-int` the integration tests in `test/integration/` against a
disposable Postgres, `make coverage` both with minimums (92% lines and statements, 90% functions,
85% branches). `make migrate`, `make seed` and `make generate` (new Drizzle migration) work on the
dev database. OpenAPI docs are at `/api/docs`; `make openapi` exports `openapi.json` and
`make client` regenerates the typed web client.

**Worth reading:** `src/domain/migrations/0006_event_triggers.sql` (outbox triggers),
`src/jobs/outbox-relay.job.ts`, `src/jobs/event-platform.ts` (topics and the `api` consumer
group), `src/domain/repositories/demo.repository.ts` (`SKIP LOCKED` leasing),
`src/common/ai/budgeted.provider.ts`, `src/services/appointments.service.ts`.
