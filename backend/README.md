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
`OTEL_EXPORTER_OTLP_ENDPOINT` is set (ADR 0025), in production and under `make up` alike.

**Operations:** failed logins (10 per email per 15 minutes) and clinic sign-ups (10 per address
per hour) are counted in the `rate_limit_hits` table, so the limits hold across restarts and api
instances; the `rate-limit-retention` job deletes hits older than the longest window every ten
minutes. Errors go to Sentry or GlitchTip when `SENTRY_DSN` is set (`SENTRY_ENVIRONMENT`, and
`SENTRY_RELEASE`, which defaults to `pet-portal-api@<package version>`): only 5xx responses, tagged
with method, route and request id, never request bodies, headers, query strings or IPs. Every AI
fallback (triage, visit summary, briefing, article embeddings, assistant retrieval, demo replies)
logs a warning with the reason. `GET /pets/:id/records/:recordId/explanation` explains one lab,
imaging or visit record to the owner in plain words (`record-explain` agent);
the text is cached per record in `record_explanations` (records are immutable), except when it came
from the budget fallback. A dropped database connection (Postgres restart) is logged and the
pool reconnects on the next query; the outbox relay retries with backoff and a failed scheduled
job runs again at its next slot. In demo sessions `GET /api/v1/demo/events` lists the sandbox
clinic's 30 latest outbox events (type, topic, time, delivery state, trace id; never the payload).

**Inbox triage and quick replies:** when an owner starts a thread or replies, the api asks the model
(`inbox-triage` agent) for an urgency (`routine`, `soon`, `urgent`), a one-line reason and a suggested
action (`reply`, `book`, `call`) from the last six messages, the pet's species and its five latest
records. It runs after the message is saved without delaying the response, is stored in
`conversations.triage`, and a `message:new` push tells the clinic's inbox to refresh; a failure is
logged and the thread simply has no triage. Owners never receive it: the owner-facing conversation
omits the field. `POST /conversations/{id}/quick-replies` (`quick-replies` agent) returns up to three
suggestions of at most 80 characters for whoever asks, professional and record-bound for the vet,
simple follow-ups for the owner; nothing is sent until the person edits and presses Send.

**Assistant conversations:** the owner's assistant keeps its chats in `assistant_conversations` (one
owner, one pet, one clinic; titled with the first question, cut to 80 characters) and
`assistant_messages` (role, text, the answer's citations and suggested visit). `POST
/pets/{id}/assistant` takes the question and an optional `conversationId`; without one it starts a
conversation. The api reads the history from the database (the last four turns go to the
`assistant` agent), stores the question and the answer only once the answer is in, bumps
`updated_at` and returns the answer with the conversation's id and title; a failed answer stores
nothing and does not count towards the daily limit. `GET /assistant/conversations` (newest first,
with message counts, `?petId=`), `GET /assistant/conversations/{id}` and `DELETE
/assistant/conversations/{id}` serve only the asking owner's chats: anyone else's is a 404, vets
and admins get 403.

**Admin analytics:** `GET /api/v1/admin/analytics/dashboard?clinicId=&period=30d|90d|12m` returns the
dashboard for one clinic or for every clinic except the demo sandboxes. Periods end yesterday (UTC)
and are compared with the same span before. KPIs: appointments, completion rate (completed of
completed, cancelled and no-shows), no-show rate (no-shows of completed and no-shows), new patients
(pets whose first completed visit falls in the period), active owners (owners with a completed
visit), revenue invoiced (billing's summary per clinic, left out when billing does not answer for
every clinic or the currencies differ) and AI requests (chat calls in `ai_usage`, always platform
wide). Charts: appointments per full week by outcome, the weekly no-show rate, new patients per
full week (per full calendar month for 12 months), the top visit reasons, the species mix and
visits by weekday and hour in each clinic's own time. `AnalyticsRepository.dashboardForAdmin` runs
eight grouped queries in parallel; `AnalyticsService` shapes them (weeks, months, shares, changes).
`GET /api/v1/admin/analytics/insights` (same filters, `refresh=true` to regenerate) hands the
figures, not rows, to the `dashboard-insights` agent: three to six findings, each citing one
figure id, plus up to two follow-up questions for the question console. Findings that cite an
unknown figure, or contain a number that is not in their figure's facts, are dropped; fewer than
three are topped up from rules, and a model failure falls back to rule findings. The analysis is
cached per clinic, period and day, except when it came from the budget fallback or the rules.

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
`src/common/ai/budgeted.provider.ts`, `src/services/appointments.service.ts` (booking rules, the pre-visit brief, home-care instructions drafted from the visit's records and the owner's preparation notes cached for a day).
