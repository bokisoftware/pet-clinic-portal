# api

Node 24, Fastify 5, TypeBox, Drizzle on Postgres with pgvector, kafkajs, socket.io with the Postgres adapter (pushes reach browsers connected to any api instance; ADR 0024).

**Owns** clinics, users and roles, pets and their photos, appointments, medical records, messages
and their images, notifications, the medication list, clinic briefings, the knowledge base, the AI
assistant and agents, the demo sandboxes and the outbox that publishes every domain event to Kafka.

**Layout** (ADR 0030): one folder per feature under `src/features/` (controller, service, TypeBox
schema, repositories and the feature's AI agents with their prompts), `src/db/` for the Drizzle
tables, migrations and seed, `src/jobs/`, and `src/common/` for auth, config, errors, enumerations
(`vocabulary.ts`), the AI provider interface (`common/ai/`), realtime, Kafka and tracing. Wiring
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
omits the field. `GET /conversations/{id}/quick-replies` (`quick-replies` agent) returns up to three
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

**Campaigns (api side):** the campaigns service (`services/campaigns`) sends clinic campaigns and
reads the people it needs from the api with a service token. `POST /api/v1/internal/campaign-audience`
takes `{ clinicId, filter }` (`species`, `vaccinationDue`, `noVisitForMonths`, `upcomingAppointment`,
all optional, all must hold) and returns the clinic name and its active owners the filter selects,
sorted by name: `vaccinationDue` means the latest record of a vaccine for a pet that is not archived
falls due within 30 days or is overdue, `noVisitForMonths` that none of the owner's pets had a
completed visit in that many months, `upcomingAppointment` a requested or confirmed visit still
ahead (`CampaignAudienceRepository`). `GET /api/v1/internal/users/{id}/contact` returns one user's
email, name, role, clinic and clinic name, manager and active flags. Both refuse anything but a
service token. Migration `0026_campaign_messages` adds the `campaign.message` notification kind and
two triggers on `notifications`: marking a `campaign.message` read (alone or with read-all) writes
`petportal.notification.read.v1` `{ notificationId, userId, deliveryId, at }`, and every new
`appointment.reminder` writes `petportal.appointment.reminder.v1` (appointment, clinic and its name
and time zone, pet, owner, start), both to the topic `petportal.notifications`. The `api` consumer
group also reads `petportal.campaigns`: `petportal.campaign.message.v1` becomes a `campaign.message`
notification for that user in that clinic (data `{ deliveryId, campaignId, title, body, link }`),
pushed over the socket like the other kinds; messages older than seven days, for unknown or
inactive users, and `petportal.campaign.sent.v1` are skipped. `POST /api/v1/campaigns/draft`
(`{ clinicId, goal }`, goal up to 300 characters; administrators for any clinic, managers for their
own) asks the `campaign-draft` agent for `{ name, subject, body, ctaLabel, ctaPath, audience }`. The
agent is given the clinic's owner-portal pages (book a visit, pets, appointments, invoices, messages,
assistant) and the values an audience may use (the pet species and 3, 6, 12 or 24 months without a
visit); a path it was not given becomes the booking page, Markdown is stripped and every field is
capped (80, 120, 2000 and 40 characters). `audience` has the campaign filter's fields (`species`,
`vaccinationDue`, `noVisitForMonths`, `upcomingAppointment`); unknown fields and values are
dropped, never an error, so it may be `{}` (every owner). In the demo it counts against the AI budget and falls
back to the fake provider's fixed draft.

**Run alone:** `make up` starts the dev app beside the production build, with `api-dev` in watch
mode on host port 7402 (`API_DEV_PORT`); it needs `services/portal/.env` (copy `services/portal/.env.example`). `make test` runs the unit
tests (`src/**/*.test.ts`), `make test-int` the integration tests in `test/integration/` against a
disposable Postgres, `make coverage` both with minimums (92% lines and statements, 90% functions,
85% branches). `make migrate`, `make seed` and `make generate` (new Drizzle migration) work on the
dev database. OpenAPI docs are at `/api/docs`. Every route has a verb-first `operationId` and every
enum and reused object a `title`, because the web client is generated from this document with Hey
API (ADR 0028): `make contract` exports `openapi.json` and regenerates the client, and during
`make up` the `openapi-watch` service rewrites `openapi.json` on every save.

**Worth reading:** `src/db/migrations/0006_event_triggers.sql` (outbox triggers; `0026` adds the
notification triggers),
`src/jobs/outbox-relay.job.ts`, `src/jobs/event-platform.ts` (topics and the `api` consumer
group), `src/features/demo/demo.repository.ts` (`SKIP LOCKED` leasing),
`src/common/ai/budgeted.provider.ts`, `src/features/appointments/appointments.service.ts` (booking rules, the pre-visit brief, home-care instructions drafted from the visit's records and the owner's preparation notes cached for a day).
