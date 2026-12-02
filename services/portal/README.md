# api

Node 24, Fastify 5, TypeBox, Drizzle on Postgres with pgvector, kafkajs, socket.io with the Postgres adapter (pushes reach browsers connected to any api instance;).

**Owns** clinics, users and roles, pets and their photos, appointments, medical records, messages
and their images, notifications, the medication list, clinic briefings, the knowledge base, the AI
assistant and agents, the demo sandboxes and the outbox that publishes every domain event to Kafka.

**Layout**: one folder per feature under `src/features/` (controller, service, TypeBox
schema, repositories and the feature's AI agents with their prompts), `src/db/` for the Drizzle
tables, migrations and seed, `src/jobs/`, `src/domain/` for the rules and enumerations every feature shares
(`vocabulary.ts`, booking rules, opening hours, notification text), and `src/common/` for auth, config, errors, the AI provider interface (`common/ai/`), realtime, Kafka and tracing. Wiring
is by hand in `src/app.ts`; `src/telemetry.ts` starts OpenTelemetry when
`OTEL_EXPORTER_OTLP_ENDPOINT` is set, in production and under `make up` alike.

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
job runs again at its next slot. The `sandbox-rebuild` job runs every minute and rebuilds demo clinics whose visitor has left (`db/seed/rebuild.ts`). `GET` and `PUT /api/v1/ai/settings` hold the AI switches: per clinic for vets, per account for pet owners and admins; `features/ai-settings/ai-gate.ts` refuses a switched-off feature on every AI route.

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
API: `make contract` exports `openapi.json` and regenerates the client, and during
`make up` the `openapi-watch` service rewrites `openapi.json` on every save.

**Worth reading:** `src/db/migrations/0006_event_triggers.sql` (outbox triggers; `0026` adds the
notification triggers),
`src/jobs/outbox-relay.job.ts`, `src/jobs/event-platform.ts` (topics and the `api` consumer
group), `src/features/demo/demo.repository.ts` (`SKIP LOCKED` leasing),
`src/common/ai/budgeted.provider.ts`, `src/features/appointments/appointments.service.ts` (booking rules, the pre-visit brief, home-care instructions drafted from the visit's records and the owner's preparation notes cached for a day).

## Why it is built this way

### Feature folders in the portal service

- **One folder per feature** under `src/features/`: controllers, services, the TypeBox schema, the
  repositories of the tables the feature owns, and its AI agents with their prompts.
- **`src/db/`** holds the Drizzle tables, migrations, seed and connection. `src/common/` keeps only
  code with no feature knowledge, grouped into `auth/`, `http/`, `limits/`, `observability/`,
  `clients/`, `events/`, `realtime/` and `ai/`.
- **Between features only repositories, schemas and exported types cross.** `NotificationsService`
  stays the one shared service. Controllers never reach a repository or `db/`.
- **`src/domain/`** holds what every feature shares about the clinic itself: enumerations, booking
  rules, opening hours, appointment statuses, triage, notification text and record data. It imports
  only `common/time` and `common/schema`.
- **A feature has one service per job.** Auth is `LoginService`, `RegistrationService`,
  `SessionsService` and `ProfileService` (built together by `createAuthServices`), with
  `ProviderSignInService` for Google and Microsoft and `AccountMail` for the emails they send; a
  failed account email is logged and does not fail the request. The demo's entry flow is
  `DemoVisitService`. Dashboard figures are computed in `analytics/dashboard-figures.ts` and
  `analytics/insight-facts.ts`; `AnalyticsService` loads and delegates.
- **Every enumeration is written once,** in `domain/vocabulary.ts`. Drizzle, TypeBox and the TS types
  are built from it.
- **Service input and result types are `Static<>` of the schema** where they describe the same data.

What follows from it:

- Routes, the OpenAPI document, the database and the events are unchanged.
- Built prompts land in `dist/features/<feature>/agents/` (the Dockerfile copies the `.md` files after
  `tsc`). Migrations and seed land in `dist/db/`, and the compose, Kubernetes and Podman commands run
  `dist/db/migrate.js` and `dist/db/seed/index.js`.

### Feature folders with one-way dependencies

The backend is organised by feature: `features/<feature>/` holds its controller, service, schemas,
repositories and agents, next to `jobs/`, `db/` (schema, migrations, seed), `domain/` and `common/`. Inside a
feature a controller imports its services and schemas, a service its repositories and agents, a
repository only `db/` and `common/`. The full table is under Feature Rules in
[`docs/backend.md`](../../docs/backend.md#feature-rules).

Deliberate allowances, each visible as a named rule in the config:

- Between features only repositories, schemas and exported types cross; `NotificationsService` is
  the one service other features may call.
- The seed may use `common/ai/**`, because knowledge chunks are embedded at seed time.
- Repository methods that read across clinics come in two named families: `*AllClinics` for the
  jobs, and `*ForAdmin` for the admin analytics tools, which take an optional `clinicId` because the
  admin role is the one that names a clinic explicitly.

What follows from it:

- A new feature touches one file per layer; there is no feature folder to discover.
- Cross-entity logic lives in the service that owns the use case, which receives every
  repository it needs in its constructor.

### Manual dependency injection in app.ts

Every service and repository is a class that takes its dependencies as constructor
arguments. `buildDeps(config, overrides)` in `services/portal/src/app.ts` is the single place where
concrete classes are instantiated, and `buildApp` wires controllers to the services it
produced. Repositories declare an interface in the same file
(`export interface PetsRepo` + `export class PetsRepository implements PetsRepo`); services
depend on the interface.

Tests call `buildApp` or `buildDeps` with fakes injected through `overrides`
(`FakeClock`, `FakeProvider`, `FakePublisher`, in-memory repositories under `test/fakes/`).
The jobs CLI (`jobs/run.ts`) reuses `buildDeps` without HTTP.

What follows from it:

- The whole object graph is readable top to bottom in one function.
- Adding a dependency means adding a constructor parameter and one line in `buildDeps`.
- There is no lazy resolution, no scopes and no magic; a missing dependency is a compile error.

### Drizzle ORM with committed SQL migrations

Drizzle ORM for typed queries and `drizzle-kit generate` for migrations. The schema lives in
`services/portal/src/db/schema/*.ts`; generated SQL in `services/portal/src/db/migrations/` is reviewed
line by line and committed. Where Drizzle cannot express a construct, the generated file is
edited before it is committed:

- `CREATE EXTENSION vector` and `btree_gist` are prepended to the first migration.
- The exclusion constraint `appointments_vet_no_overlap` is appended to it.

Migrations are applied by `db/migrate.ts` (`make migrate`), never on application boot.
Drizzle numbers migrations from `0000`; the first migration is `0000_initial_schema`, which is
what the architecture document calls "migration 0001".

Seeding is separate (`db/seed/`): a truncate-and-reload runner. `manifest.json` holds the
fixed ids and credentials of the hand-written fixtures; `generated.json`, written by
`tools/seedgen`, holds the generated clinics and the demo sandboxes.

What follows from it:

- Row types come from `$inferSelect`/`$inferInsert`; repositories return them unchanged.
- A committed migration is never edited; schema changes add a new one (`make generate`).
- Migrations carry no comments; the reason for custom SQL is recorded in this README.

### AI behind a provider interface, no agent framework

`common/ai/provider.ts` defines `ModelProvider` (`complete`, `embed`, and an optional `rerank`), and
`common/ai/create-provider.ts` defines `createProvider(config)`. Two adapters live in
`common/ai/providers/`: `openai-compatible` (plain `fetch` against any server
speaking the OpenAI chat/embeddings API) and `fake` (offline, deterministic: hashed bag-of-words
embeddings, scripted completions keyed by the `# agent:` header of the prompt). No vendor SDK is
imported anywhere else. Every agent is a plain class with `run(input)`; prompts are markdown files
interpolated with a `{{var}}` helper.

Retrieval (`common/ai/retrieval.ts`) takes `{ ownerId, petId }` as required parameters and reads
through a `RetrievalSources` interface that the assistant service fulfils with repositories, so the
AI layer never imports the domain layer and there is no unscoped retrieval function.

Tests and the e2e stack run with `AI_PROVIDER=fake`; seeding embeds knowledge chunks with the
configured provider, so dev and test databases have usable vectors without a key.

What follows from it:

- Swapping vendors is a new adapter plus config; agents and services do not change.
- The fake provider's scripts are part of the contract: e2e tests assert on them.
- The analytics agent's tool loop is a visible loop capped at five tool calls, not a framework
  callback.

### Socket.IO for real-time notifications, push-only

Socket.IO 4 attached to Fastify's HTTP server (`common/realtime/socket.plugin.ts`). One
namespace, one room per user (`user:{userId}`), JWT access token in the handshake verified by
the same `verifyToken()` the HTTP layer uses. The server emits `notification:new` and
`notification:unread-count`; the client never emits. Every write (mark read, mark all read)
goes through REST, and the client refetches the list and unread count on every `connect`, so
nothing is lost while disconnected.

The service layer talks to a `NotificationPublisher` interface; `SocketIoPublisher` is the
production adapter and `NoopPublisher` serves the jobs CLI and unit tests. Notifications are
persisted first and pushed second; a failed push is logged and never fails the request.

What follows from it:

- The gateway routes `/socket.io` to the api (Vite proxies to the dev gateway), so the browser talks
  to one origin and CORS is never configured.
- Several api instances share their sockets through the Socket.IO Postgres adapter, so a push
  from one instance reaches sockets on another.
- Owner and clinic message threads use the same transport with a `message:new` event.

### Pet photos stored in Postgres, one per pet, served with ETags

- **Storage.** A dedicated table `pet_photos` holds the bytes (`bytea`) next to the metadata needed
  to serve them: `content_type`, `byte_size`, `sha256`, `uploaded_by_user_id`, timestamps, and the
  `clinic_id` every clinic-scoped table carries. `pet_id` is unique: one current photo per pet, replaced
  in place with an upsert. `pets.photo_updated_at` is the denormalised marker list endpoints expose as
  `photoUpdatedAt`, so listing pets never touches the bytes and the client has a cache key.
- **Routes.** Owners: `GET/PUT/DELETE /pets/:id/photo`. Staff: `GET/PUT /patients/:id/photo`
  (admins add `?clinicId`). Upload is `multipart/form-data` with one part named `file`, buffered by
  `@fastify/multipart` with a 5 MB limit; the route refuses a truncated part with 400.
- **Validation.** The image type comes from the magic bytes (JPEG, PNG, WebP, AVIF); the declared MIME
  type and file name are ignored. SVG is refused: it can carry scripts.
- **Serving.** The bytes go out with `Content-Type`, `Content-Length`, a strong `ETag` (the SHA-256) and
  `Cache-Control: private, no-cache`, so the browser revalidates; a matching `If-None-Match` returns 304. Because the API
  uses bearer tokens, the browser cannot load the image through a plain `<img src>`; the frontend fetches
  it with the API client (`parseAs: 'blob'`) and shows an object URL, cached per `photoUpdatedAt`.
- **Seed.** `services/portal/src/db/seed/assets/` holds `dog.avif` (Max) and `cat.jpg` (Luna); the seed
  reads them relative to its own file in both `src` and `dist` (the Dockerfile copies the folder).

What follows from it:

- Storage sits behind `PetPhotosRepository`; routes, service rules and the client do not depend on
  where the bytes live.
- Database size grows with photos; the 5 MB cap and one-per-pet rule bound it. Backups include photos.
- Access control is inherited from `PetsService` (`getMine` / `getPatient`), so there is no second
  authorisation path to keep in sync.

### Staff bookings, clinic-added clients and invite links

- `POST /appointments` accepts vets. A staff booking is `confirmed` at once, may start any time from
  now (no one-hour lead), may name any active vet of the clinic, and still respects opening hours
  and the vet's other bookings. The owner is notified, and so is the assigned vet when a colleague
  booked for them.
- `POST /clients` (vet) creates an owner whose `users.password_hash` is null. Such an account
  cannot log in; a check constraint allows a null password only for owners.
- `POST /clients/{id}/invite` (vet) returns a one-time link valid for 7 days. Only the SHA-256 of
  the 256-bit token is stored (`users.invite_token_hash`, unique); a new invite replaces the old one.
  `POST /auth/activate` sets the password, clears the token, bumps the token version and logs in.
- Registering with the email of a client the clinic added is refused. Claiming by email alone
  would let anyone who knows a client's address read their pet's records.
- `POST /patients` (vet) adds a pet for a client of the vet's clinic.

What follows from it:

- Inserting an appointment as `confirmed` emits `petportal.appointment.confirmed.v1` without a
  preceding `requested`; billing and insights already handle events in any order.
- The vet UI gains Add patient (pick a client or create one inline), Book appointment on the
  patient page and New appointment on the schedule, both over the clinic's free slots, and a portal
  invite in the patient's action menu while the owner has no password.

### Grounded admin briefings and an offline medication index

- The api collects facts for a clinic: invoiced revenue and drafts from billing, lapsed clients
  and last week's unusual numbers from insights, no-show rates from its own data. Each fact has an
  id. The model writes a headline and three to five points as JSON, and every point lists the ids
  of the facts it uses; points without a known id are dropped. When the model fails or nothing is
  left, a rule-based briefing built from the same facts is shown, marked as written by rules.
- A briefing is cached for the day only when every source answered.
- Insights computes lapsed clients (seen one to two years ago, nothing booked) and weekly anomalies
  (last full week against the 12 before it, median and scaled MAD, |z| ≥ 2.5).
- Medications come from the UK VMD Product Information Database (Open Government Licence v3.0),
  converted by `tools/meddata` into a committed JSON file and loaded into Postgres as reference
  data when it changes. Search is trigram matching on name and active substances, with products
  for the pet's species first.

What follows from it:

- Briefings are only as good as the facts; the seed had to become realistic (spread future
  bookings, some lapsed clients) for them to read sensibly.
- The medication list is UK-specific; another country needs another converter.

### Message photos, read receipts and real-time fan-out

- **Photos.** `POST /conversations/{id}/images` accepts JPEG, PNG, WebP or AVIF up to 5 MB, checks
  the magic bytes, then re-encodes with sharp to WebP at most 1600 px on the long edge. Re-encoding
  drops EXIF, so a phone photo never carries its GPS position into the clinic. The image lives in
  `message_attachments` in Postgres, like pet photos, and is served only through the
  conversation's own access checks, so a nightly reset deletes it with its sandbox.
- **Read receipts.** The existing per-user read markers are enough: a thread returns
  `otherReadAt`, the latest read time of the other side (any vet for the owner, the owner for the
  clinic). Marking a thread read pushes `message:new` to both sides so "Seen" appears live.
- **Events.** A database trigger writes `petportal.message.sent.v1` to the outbox in the same
  transaction as the message, on topic `petportal.messages`, keyed by conversation. It carries ids,
  who wrote it (clinic or owner) and the length, never the text.
- **Fan-out across api instances.** Sockets are held in memory by the instance a browser is
  connected to, so an event raised on instance A would miss a browser on instance B. The socket.io
  Postgres adapter (`@socket.io/postgres-adapter`) relays emits between instances with
  `LISTEN/NOTIFY` on the database every instance already uses. Kafka was considered: a
  `petportal.messages` consumer per instance would work, but every instance would need its own
  consumer group to see every message, and the delivery path would depend on the broker for
  something that must feel instant. Postgres adds no new moving part.

Two api instances now run at once on one database: the production build (`make serve`) and the dev
app (`make up`, services `api-dev` and `web-dev`). The socket.io Postgres adapter
(`@socket.io/postgres-adapter`, MIT) is therefore on in the server (`buildApp({ realtimeFanout:
true })` in `src/server.ts`): every emit is relayed to the other instances over `LISTEN/NOTIFY`, and
payloads above Postgres's notification limit go through the `socket_io_attachments` table
(migration 0027). It uses its own pool of two connections. Tests build the app without it, except
`test/integration/messaging/realtime-fanout.test.ts`, which connects a browser socket to one instance and
emits from another.

What follows from it:

- Photos add sharp, a native dependency, to the api image.
- Payloads over `NOTIFY` are limited to 8 KB; socket events carry only ids, so they fit.
