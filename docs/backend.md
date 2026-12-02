# Backend

## Feature Rules

Each feature folder holds its controllers, services, schemas, repositories and agents. Inside a
feature, dependencies point one way:

```
controller → service → repository → db/
    ↓           ↓          ↓
  schema      agents     common
```

| Part | Owns | May import | Must not |
|---|---|---|---|
| `*.controller.ts` | route registration, schema binding, auth preHandlers, mapping service results to HTTP | its services and schemas, `common` | touch `db/`, a repository or `jobs/`, contain business rules, catch errors |
| `*.service.ts` | business rules, orchestration, authorization decisions (not role gating), agent invocation, notification emission | repositories, `db/schema` types, agents, `common` | import Fastify, controllers or jobs |
| `*.repository.ts` | SQL for one aggregate | `db/`, `common`, other repositories | import services, controllers, agents or jobs |
| `*.schema.ts` | TypeBox request/response types | `common`, other schemas | import anything else |
| `agents/` | prompts and parsing of model output | `common` (and type-only imports) | import services or repositories |
| `jobs/` | scheduled entry points, the event platform | feature services and repositories, `common` | import controllers or schemas |
| `db/` | Drizzle schema, migrations, seed, connection | `common/config`, `common/http/errors`, `common/time`, `domain/vocabulary` (the migrate CLI also the logger; the seed also the logger, validation, notification text and `common/ai` for embeddings) | import features or jobs |
| `domain/` | rules and words every feature shares: enumerations (`vocabulary.ts`), booking rules, opening hours, appointment statuses, triage, notification text and data, record data | `common/time`, `common/schema` | import features, `db/`, jobs or the rest of `common/` |
| `common/` | cross-cutting: config, errors, logger, auth, clock, realtime, events, ai | `common/` and `domain/vocabulary` | import features, `db/` or jobs |

Between features, only repositories, schemas and exported types cross: a service that needs pets,
users or clinics receives those repositories in its constructor. `NotificationsService` is the single
service other features may call.


## Data Model

Most tables have `id uuid pk default gen_random_uuid()`, `created_at timestamptz` and `updated_at timestamptz`. Soft delete only where stated.

```
clinics 1 ──< users (role = vet)       staff, scoped to the clinic
clinics 1 ──< users (role = owner)     owners, scoped to the clinic; one person, two clinics → two accounts
owners  1 ──< pets                     pet's clinic = owner's clinic, fixed at creation
pets    1 ──< records
pets    1 ──< appointments >── 1 users (role = vet, same clinic)
owners  1 ──< conversations ──< messages
users   1 ──< notifications            inbox, scoped to the clinic
```

Every row below the clinic carries `clinic_id` directly (copied from its parent at creation and never changed), so clinic-isolation checks are a single column comparison in every service and repository.

### clinics
`slug unique` (used in URLs and login), `name` (unique, case-insensitive), `address`, `timezone` (IANA), `opening_hours jsonb` (per weekday: open/close or null), `is_active`.

### users
`clinic_id fk clinics nullable`, `email`, `password_hash nullable`, `invite_token_hash`, `invite_expires_at`, `role enum('owner','vet','admin')`, `display_name`, `specialties text[] nullable`, `is_manager`, `is_admin`, `preferences jsonb` (time zone, date order, hour cycle), `token_version`, `is_active`.

Constraints:
- `(role in ('owner','vet')) = (clinic_id is not null)`: owners and vets always belong to exactly one clinic; admin accounts never do.
- `unique (clinic_id, email)`; partial `unique (email) where clinic_id is null` (admin accounts); partial `unique (email) where role = 'vet'` (vet emails are unique across clinics).
- `is_admin` only on vets. A password is required unless the user is an owner who has not activated an invite yet.
- `token_version` increases on a password change, an invite activation and a change of admin access; refresh tokens carry it, so older sessions end.

### owners
`user_id fk users unique`, `clinic_id fk clinics`, `phone`.

### pets
`owner_id fk owners`, `clinic_id fk clinics`, `name`, `species enum('dog','cat','rabbit','bird','reptile','other')`, `breed nullable`, `sex enum('male','female','unknown')`, `birth_date date nullable`, `neutered bool`, `microchip nullable`, `archived_at nullable` (soft delete), `photo_updated_at nullable`. Microchip is `unique (clinic_id, microchip)`.

### pet_photos
One photo per pet, bytes in Postgres: `pet_id`, `clinic_id`, `content_type`, `byte_size`, `data bytea`, `uploaded_by_user_id`.

### records
`pet_id fk pets`, `clinic_id fk clinics`, `author_user_id fk users`, `kind enum('weight','vaccination','medication','visit','note','lab','imaging','procedure','allergy')`, `occurred_at timestamptz`, `data jsonb` (shape per kind, validated by TypeBox in the service), `summary text nullable` (owner-facing plain language, AI-generated for `visit`). `record_explanations` caches the AI explanation of a record.

### appointments
`pet_id fk pets`, `clinic_id fk clinics`, `vet_user_id fk users`, `starts_at`, `ends_at`, `status enum('requested','confirmed','completed','cancelled','no_show')`, `reason`, `urgency enum('routine','soon','urgent') nullable` (from triage), `triage_note nullable`, `cancelled_by_user_id nullable`, `cancel_reason nullable`.

Constraint: `exclude using gist (vet_user_id with =, tstzrange(starts_at, ends_at) with &&) where (status in ('requested','confirmed'))`, so no overlapping bookings per vet.

### notifications
`clinic_id fk clinics`, `recipient_user_id fk users`, `kind enum` (section 12.4), `title`, `body`, `data jsonb` (ids and, for campaign messages, title, body and link), `dedupe_key text nullable unique`, `read_at nullable`. Index: `(recipient_user_id, read_at, created_at desc)`.

### conversations, messages, conversation_reads, message_attachments
Owner–clinic messaging. A conversation has `clinic_id`, `owner_id`, optional `pet_id`, `subject`, `status open|closed`, `assigned_vet_user_id`, `last_message_at` and an AI `triage` (urgency, reason, suggested action). Messages have an author and a body; read markers are per user; image attachments are stored as re-encoded bytes.

### assistant_conversations, assistant_messages
Saved assistant chats per owner and pet, with citations and the suggested appointment.

### knowledge_articles, knowledge_chunks
Articles: `clinic_id nullable` (null = global), `title`, `body`, `species text[] nullable`, `published`. Chunks: `article_id`, `chunk_index`, `content`, `embedding vector(768)` with an `hnsw (embedding vector_cosine_ops)` index.

### medications
The UK VMD product index: name, holder, active substances, target species, category, form, therapeutic group, controlled flag, SPC link, searched with full text and trigram.

### outbox_events, consumed_events
The transactional outbox: `topic`, `message_key`, the CloudEvents `envelope`, `traceparent`, `published_at`, `attempts`, `last_error`, `dead_at`. `consumed_events` makes the API's Kafka consumer idempotent.

### demo_sandboxes, demo_sessions, demo_ip_usage, ai_usage, rate_limit_hits, socket_io_attachments
The sandbox pool and leases, per-session and per-IP-group AI counters, AI calls and tokens per day and provider, sliding-window rate limits (failed logins, sign-ups), and the Socket.IO Postgres adapter's table.

## Business Rules (live in services)

### Clinics & staff
- Admins create clinics; `POST /auth/signup` creates a clinic with its first vet as manager. Admins and clinic managers create staff without typing a password: the new vet gets an emailed link, valid for 7 days, to set their own (`CreateStaffBody.password` stays optional for scripts). A vet email is unique across clinics. A manager or admin reactivates a deactivated vet (`POST /clinics/:id/staff/:userId/reactivate`), and an admin reactivates a clinic together with the accounts that were switched off with it (`POST /clinics/:id/reactivate`).
- Managers (and admins) edit the clinic settings, including its portal name (slug), which stays unique, and the team. A vet edits their own profile. A clinic always keeps at least one manager.
- Deactivating a clinic deactivates its staff and owners, ends their sessions and cancels its open appointments. Deactivating a vet ends their sessions and cancels that vet's open appointments; owners are notified (`appointment.cancelled`).
- Every owner and vet action is confined to their own clinic. Services compare `clinicId` from the token with the target's `clinic_id` and throw `ForbiddenError` or `NotFoundError` on mismatch. The clinic is never taken from the request for owner and vet requests; admins pass it explicitly. Repositories for clinic-scoped tables take `clinicId` as the first argument on every read and write, except methods suffixed `AllClinics`, used by jobs (section 12.6).

### Owners and clients
- Owners register against a clinic (`clinicSlug`). The email must be unused within that clinic; the same email at another clinic is a different account. Registration emails a link that confirms the address (`POST /auth/verify`); until then the portal shows a notice with "Send again" (`POST /me/verification`). `Me.emailVerified` carries the state; accounts made by the clinic or the seed count as confirmed.
- Anyone signed in changes their own email with their current password (`POST /me/email`); a forgotten password is reset by an emailed link valid for 1 hour (`POST /auth/forgot`).
- Clinic staff add clients; a client without portal access gets a one-time invite link valid for 7 days, and `POST /auth/activate` sets the password.
- An owner sees only their own pets, records, appointments, invoices, files, conversations and notifications.

### Pets
- A pet belongs to exactly one owner; its clinic is the owner's clinic, copied at creation, never changed. Staff add patients for clients of their clinic.
- Readable by the owner, any vet of the same clinic and admins. The owner adds a pet with name, species and breed and later changes only its name; the clinic edits the identity fields (`PATCH /patients/:id`), archives a patient, which cancels its future appointments, and restores it. Microchip is unique within a clinic. `birth_date` cannot be in the future.
- Photos: JPEG, PNG, WebP or AVIF by magic bytes, at most 5 MB, re-encoded on the server; served with an ETag.

### Records
- Owners create `weight` and `note`, stored with `by_owner` and shown apart from the clinic's records; vets create every kind. `occurred_at` cannot be in the future. A vet's note reaches the owner only when it is marked `shared`.
- The person who added a record deletes it within 24 hours (`DELETE /records/:id`). The delete emits `petportal.record.deleted.v1`: billing takes the line off a draft invoice and leaves issued invoices alone, insights drops a deleted weight.
- `data` per kind: weight `{ kg > 0 }`; vaccination `{ vaccine, nextDueAt? }`; medication `{ name, dosage, durationDays? }`; visit `{ diagnosis, medications[], followUpAt? }`; note `{ text }`; lab `{ test, result, unit?, referenceRange?, flag? }`; imaging `{ modality, region, findings }`; procedure `{ procedure, notes? }`; allergy `{ substance, reaction?, severity }`.
- A visit record gets an owner-facing `summary` from `records.agent` on create; a failed summary leaves it null.
- A record created by a vet notifies the owner (`record.created`).

### Appointments
- Always at the pet's clinic. Owners book their own pets (`requested`); staff book a patient of their clinic (`confirmed`). The vet must be active staff of that clinic, the pet not archived, the clinic active.
- Inside the clinic's opening hours in its time zone; in the future; owners at least 1 hour ahead (staff have no lead time). Duration 15, 30 or 60 minutes. No overlap per vet (the database constraint enforces it; the service checks first for a clean error).
- Status transitions: `requested → confirmed | cancelled`, `confirmed → completed | cancelled | no_show`. Anything else is a `ConflictError`.
- Owners may cancel or move a visit up to 2 hours before the start (a moved visit goes back to `requested`); staff cancel or move any time. Admins change nothing on a clinic's appointments. Only the assigned vet completes, and only after something was recorded for the pet since 12 hours before the visit (a note is enough); otherwise the answer is a 400 naming `records`.
- An owner books with a chosen vet or with any vet at the earliest time; the visit length comes from the clinic, and the picker opens on the first day that has a free time.
- An owner's booking runs `triage.agent` with an 8 s deadline; on failure the booking is saved without an urgency.

### Messaging
- Owners start conversations with their clinic; staff start them with a client. Staff close, reopen and assign conversations; a reply reopens a closed one. Images: JPEG, PNG, WebP or AVIF up to 5 MB, re-encoded.
- Every message pushes `message:new` to the owner and the clinic's vets; the other side gets a `message.received` notification. Read markers drive unread counts; delivery and read markers drive the Sent, Delivered and Seen receipt. The author edits or deletes a message for 15 minutes; a deleted message stays as a tombstone.
- AI: a reply draft for staff, quick replies, and an inbox triage per conversation. In demo mode an owner's message gets a reply from the sandbox vet after a short delay.

### Notifications
- Persisted first, pushed second. Push is best-effort: a failed push is logged and never fails the originating request.
- The recipient is always derived server-side from the entity, never from the request.
- Reminders and event-driven notifications carry a `dedupe_key`; inserting a duplicate is a silent no-op.
- A user reads and marks only their own notifications.

### Assistant (owner portal)
- Scope is always `{ ownerId, petId }`. Retrieval includes the pet's 20 most recent records and knowledge chunks of the pet's clinic plus global ones, filtered by species; scope arguments are required at the type level. It also answers from the pet's invoices.
- The response includes `citations` and, when the model suggests a visit, `suggestedAppointment: { urgency, durationMinutes }`. Conversations are saved and can be deleted.
- Limit: `ASSISTANT_DAILY_LIMIT` (20) questions per owner per UTC day, counted in `rate_limit_hits` (bucket `assistant`), so it holds across restarts and API processes.

### Other AI features
Vet: pre-visit brief (reason, triage note, last records, due vaccinations, weight trend; not stored), patient synopsis, visit-notes structuring, note refinement, home-care instructions after a completed visit, record explanations. Owner: visit preparation (cached for a day), record explanations. Admin: knowledge article drafts, analytics questions (`analytics.agent` with read-only tools `countAppointments`, `noShowRate`, `appointmentsByVet`, `patientsByClinic`, `revenueProxy`, at most 5 tool calls), dashboard insights, weekly clinic briefings from billing and insights figures. Admins and managers: campaign drafts. Drafts (structured visit notes, refined notes, replies, home care, articles, campaigns) are saved only when a person accepts them.

### Demo
With `DEMO_MODE=true`:
- `POST /demo/start` (Turnstile when configured, `DEMO_SESSIONS_PER_IP_HOUR` sessions per IP group per hour) leases the least recently used free sandbox clinic with `FOR UPDATE SKIP LOCKED` for `DEMO_LEASE_MINUTES` (10), sliding on every real request (background polling and token refresh do not count), and signs the visitor in as the sandbox vet. A clinic that was leased is rebuilt from the seed (`db/seed/rebuild.ts`) before it is leased again: by the `sandbox-rebuild` job every minute, or on the spot when no clean clinic is free. `503` when every sandbox is in use. `POST /demo/switch` moves between the sandbox vet and owner; `POST /demo/end` hands the sandbox back.
- The demo guard ends requests of expired sessions and blocks password changes, role switches, clinic creation and deactivation, staff deactivation and manager changes for demo sessions.
- AI budgets per session, per IP group per day and globally per day (calls and dollars); a spent budget answers from the fake provider and says so.
- Sandbox users get a random password at every seed, so a sandbox is reachable only through a lease. `make demo-reset` rebuilds every database and sandbox and is meant to run nightly.

## Auth & Authorization

- Accounts are `(clinic, email)` pairs for owners, and globally unique emails for vets and admin accounts. The owner portal lives under `/portal/:clinicSlug/...`, the clinic portal under `/clinic/...`, the admin console under `/admin`.
- `POST /auth/register` creates an owner in the named clinic. `POST /auth/signup` creates a clinic and its manager. `POST /auth/activate` sets a password from an invite. Vets are created by admins and managers; admin access is granted to vets by admins.
- `POST /auth/login` `{ clinicSlug?, email, password, as? }`. With `clinicSlug` it matches an owner of that clinic. Without it (clinic login at `/login`, admin login at `/admin/login`) it matches an admin account, else a vet by email. Ten failed attempts per clinic and email within 15 minutes are refused with 429. Returns `{ accessToken }` (JWT, `JWT_ACCESS_TTL`, 1h) and sets a refresh cookie (`JWT_REFRESH_TTL`, 7d, httpOnly).
- `POST /auth/link` emails a single-use login link valid for 15 minutes and `POST /auth/link/login` exchanges its token for a session, which also confirms the email. `POST /auth/register` and `POST /auth/signup` accept a request without a password: the account is created, nobody is logged in (202) and a login link is emailed. An account made that way gets a password through the reset link of `POST /auth/forgot`.
- `GET /auth/sign-in/:provider` starts an OpenID Connect sign-in (Google, Microsoft; `openid-client`, PKCE, state and nonce in a short-lived cookie) for the providers configured in the environment. The callback logs in an existing account with the provider's verified email, or sends the browser to the sign-up form with the email filled in.
- `POST /auth/role` switches a vet who is also an administrator between the `vet` and `admin` role; the refresh token carries the active role.
- Access token: `{ sub, role, clinicId?, mgr?, ver?, demo? }`; `mgr` marks a clinic manager, which billing uses for price lists and voiding. `clinicId` is present for owners and vets. Services call each other with a `service` role token.
- `requireRole(...)` is a Fastify preHandler used per route in controllers. Resource access (does this owner own this pet? is this pet in this vet's clinic?) is checked in the **service**. Every request and socket connection also checks that the account is still active (15 s cache).
- Socket.IO handshakes carry the same access token in `auth.token`.

## Errors

`common/errors.ts` defines `AppError` and its subclasses: `NotFoundError` 404, `ValidationError` 400, `UnauthorizedError` 401 (`DemoSessionEndedError` is one), `ForbiddenError` 403, `ConflictError` 409, `RateLimitError` 429, `UpstreamError` 502, `BusyError` 503.

One error handler maps `AppError` to an RFC 9457 problem details body (`application/problem+json`: `type`, `title`, `status`, `detail`, `code`, optional `errors` of `{ path, message }`) with its status, the body every service sends; Fastify validation errors to 400; JWT errors to 401; oversized uploads to 413; unique-constraint violations to 409; everything else to 500 with the message hidden, logged and reported to the error tracker. Services throw; controllers never catch.

## API Surface (v1)

The routes are not listed here. Each service exports an OpenAPI document that is committed (`services/*/openapi.json`); the gateway merges them into one, served at `/api/openapi.json` with a browsable copy at `/api/docs`. `make contract-check` fails when a committed document differs from the code.

## Configuration

`common/config.ts` loads from the environment, validates with TypeBox at startup and exits with a readable message on failure. It is the only file that reads `process.env`.

```
NODE_ENV, PORT, LOG_LEVEL, TRUST_PROXY
DATABASE_URL
JWT_SECRET, JWT_ACCESS_TTL, JWT_REFRESH_TTL, COOKIE_SECURE
AI_PROVIDER (fake | openai-compatible | openrouter), AI_BASE_URL, AI_API_KEY, AI_CHAT_MODEL, AI_REASONING_EFFORT, AI_TIMEOUT_MS,
AI_EMBED_BASE_URL, AI_EMBED_MODEL, AI_EMBED_QUERY_PREFIX, AI_EMBED_DOCUMENT_PREFIX, AI_RETRIEVAL_MAX_DISTANCE,
AI_RERANK_BASE_URL, AI_RERANK_MODEL, AI_RERANK_MIN_SCORE
OPENROUTER_API_KEY, OPENROUTER_BASE_URL, OPENROUTER_CHAT_MODEL, OPENROUTER_EMBED_MODEL, OPENROUTER_RETRIEVAL_MAX_DISTANCE
ASSISTANT_DAILY_LIMIT (20)
JOBS_ENABLED, VACCINATION_REMINDER_DAYS (10), APPOINTMENT_REMINDER_HOURS (24)
EVENTS_ENABLED, KAFKA_BROKERS, OUTBOX_POLL_MS, OUTBOX_BATCH_SIZE, BILLING_URL, INSIGHTS_URL
DEMO_MODE, DEMO_LEASE_MINUTES, DEMO_SESSIONS_PER_IP_HOUR, DEMO_SANDBOXES, DEMO_IP_SALT, DEMO_TRUST_CF_IP,
DEMO_AI_SESSION_CALLS, DEMO_AI_IP_DAILY_CALLS, DEMO_AI_DAILY_CALLS, DEMO_AI_DAILY_USD, TURNSTILE_SITE_KEY, TURNSTILE_SECRET
SENTRY_DSN, SENTRY_ENVIRONMENT, SENTRY_RELEASE, OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_SERVICE_NAME
```

`services/portal/.env.example` lists them with dev defaults (`AI_PROVIDER=openai-compatible` against the local model containers, `JOBS_ENABLED=true`, `EVENTS_ENABLED=true`). `make up` fails fast if `services/portal/.env` is missing. The root `.env` switches the compose overrides: `AI=openrouter`, `DEMO=1`, `TELEMETRY=1`, `ERRORS=1`.

## Migrations

- Edit `db/schema/*.ts` → `make generate` → review the SQL in `db/migrations/` → commit both. SQL Drizzle cannot express (extensions, the exclusion constraint, partial indexes, outbox triggers) is added to the generated migration.
- `make migrate` applies them (`db/migrate.ts`, programmatic Drizzle migrator). Never on app boot.
- Never edit a committed migration. Add a new one.
- The services run their own migrations (EF Core for billing and campaigns, Alembic for insights and documents) when they start.
- Seeding is separate (section 16). `make reset` drops the volumes, starts the database, migrates and seeds.

## Backend Conventions

- Files: `kebab-case.ts`. Classes: `PascalCase`. Suffix by layer: `.controller.ts`, `.service.ts`, `.repository.ts`, `.schema.ts`, `.agent.ts`, `.job.ts`.
- Controllers export a function taking their services and returning a Fastify plugin.
- Services return domain objects or throw `AppError`. Never `{ ok, error }` unions.
- Repositories return rows typed by Drizzle `$inferSelect` and take `$inferInsert` for writes. No business logic. Clinic-scoped methods take `clinicId` first.
- IDs are UUID strings everywhere. Dates are `Date` in code, ISO strings on the wire.
- No `any`. No default exports. No `console.log` (use the logger). No `process.env` outside `common/config.ts`. No comments in code.
