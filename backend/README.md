# api

Node 24, Fastify 5, TypeBox, Drizzle on Postgres with pgvector.

**Owns** clinics, users and roles, pets, appointments, medical records, messages, notifications,
the knowledge base, the AI assistant and agents, the demo sandboxes and the outbox that publishes
every domain event to Kafka.

**Layers** (ADR 0003): `controllers/` (routes, schemas) → `services/` (rules) →
`domain/repositories/` (SQL) → `domain/schema/`. `common/` holds auth, config, errors, the AI
provider interface, realtime and telemetry. Wiring is by hand in `src/app.ts` (ADR 0004).

**Run alone:** `make up` starts it in watch mode with its database; `make test` runs the unit tests,
`make test-int` the integration tests against a disposable Postgres, `make coverage` both with
minimums. OpenAPI docs are at `/api/docs`; `make openapi` exports `openapi.json` and `make client`
regenerates the typed web client.

**Worth reading:** `src/domain/migrations/0006_event_triggers.sql` (outbox triggers),
`src/jobs/outbox-relay.job.ts`, `src/domain/repositories/demo.repository.ts` (`SKIP LOCKED`
leasing), `src/common/ai/budgeted.provider.ts`, `src/services/appointments.service.ts`.
