# Pet Portal — Architecture

This document describes how Pet Portal is built: the Node API, the React app, the end-to-end tests and the services around them, in one repository, fully containerized. Decisions and their reasons are recorded as ADRs in `docs/adr/`; each service under `services/` has its own README with its endpoints and events.

---

## 1. Purpose

A veterinary portal with three portals (owner, clinic, admin) in one React app, sharing one Node API, with Playwright end-to-end coverage.

- **Clinics** are the tenant. A clinic has staff (users with the `vet` role), owners (users with the `owner` role) and patients (pets). Owner and vet accounts exist only within a clinic: the same person with pets at two clinics has two separate accounts, one per clinic. A pet belongs to one owner and therefore to one clinic. There is no separate vet entity.
- **Owners** register with a clinic or activate an invite from it, add pets, keep records (weight, medications, notes, allergies), book appointments, see invoices and files, message the clinic, and ask an AI assistant questions grounded in their pet's records and the clinic's knowledge base.
- **Vets** (clinic staff) work from a Today page, a calendar and an inbox; see pre-visit briefs and AI summaries; write visit notes that are turned into structured records; manage patients, clients, files, invoices and price lists. A vet with the manager flag also edits the clinic settings and the team and runs campaigns.
- **Admins** manage clinics, staff, administrators and the knowledge base, read an analytics dashboard and weekly briefings, run campaigns, and ask natural-language questions over clinic data. A vet can also hold admin access and switch between the clinic and the admin console.
- **Everyone** has an in-app notification inbox with real-time delivery (section 12).

Around the API, separate services own billing (.NET), campaigns and email (.NET), insights (Python) and documents (Python). They talk to the API through Kafka events and service-token HTTP calls (section 12.10). A public demo mode leases a private sandbox clinic to each visitor (section 7, Demo).

The codebase is also a teaching codebase: conventional layering, explicit over clever.

---

## 2. Stack

| Concern | Choice | Notes |
|---|---|---|
| Runtime | Node 24 | ESM only |
| Language | TypeScript 5.x, `strict: true` | `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true` |
| HTTP | Fastify 5 | with `@fastify/type-provider-typebox`, `@fastify/multipart`, `@fastify/cookie` |
| Validation / OpenAPI | TypeBox + `@fastify/swagger` + `@fastify/swagger-ui` | schemas are the contract; OpenAPI generated, never hand-written; docs at `/api/docs` |
| Database | PostgreSQL 16 + `pgvector` | one Postgres server; the API's database is `pet_portal`, each service has its own database |
| Data access | Drizzle ORM + `drizzle-kit` | migrations generated as SQL and committed |
| Auth | `@fastify/jwt` + `bcryptjs` | role and clinic claims in the access token, refresh token in an httpOnly cookie |
| Real-time | Socket.IO 4 | attached to Fastify's HTTP server; push-only; fan-out across API instances through `@socket.io/postgres-adapter` (section 12) |
| Events | Kafka (KRaft, `apache/kafka`) + `kafkajs` | transactional outbox written by Postgres triggers, CloudEvents 1.0 envelopes (ADR 0015) |
| Background jobs | `node-cron`, in-process | section 12.6 |
| Logging | Pino | structured JSON, request id on every line |
| Telemetry | OpenTelemetry (traces, metrics, logs), Sentry SDK to GlitchTip | optional compose overrides (ADR 0025) |
| Tests | Vitest | unit + integration |
| E2E | Playwright + `@axe-core/playwright` | `e2e/`, runs against the containerized stack |
| Arch enforcement | `dependency-cruiser` | part of `make check` |
| Lint/format | ESLint 9 flat config, Stylelint (frontend), Prettier | frontend rules in section 18 are enforced by ESLint |
| Package manager | pnpm | |
| Containers | Docker + Docker Compose | everything runs in containers: API, Postgres, migrations, seed, tests, lint, typecheck, audits. See section 19 |
| AI provider | behind an interface; adapters `fake`, `openai-compatible`, `openrouter` | local models in Docker by default (ADR 0012), OpenRouter by configuration (ADR 0022) |

Frontend: React 19, Vite, TypeScript, React Router, TanStack Query, MUI v7 (path imports, CSS-variables theme), react-hook-form, Hey API (`@hey-api/openapi-ts`) for the generated contract (types, SDK, TanStack Query options, Zod schemas, MSW handlers; ADR 0028), `socket.io-client`, `short-uuid`, Vitest + Testing Library + MSW.

Services: billing and campaigns are .NET 10 (ASP.NET Core minimal API, EF Core, Npgsql, Confluent.Kafka); insights and documents are Python 3.12 (FastAPI, SQLAlchemy, Alembic, aiokafka) and share `services/libraries/petportal-service`.

Not used: NestJS, DI containers (Awilix, tsyringe, InversifyJS), MediatR-style buses, TypeORM/Prisma/Sequelize, any agent framework, a separate vector database, GraphQL, monorepo workspace tooling (Turborepo, Nx, pnpm workspaces), CI pipelines (every gate runs locally through `make` and the pre-push hook), `sx`/`styled()`/emotion in application code, Redux or any global state library.

---

## 3. Repository Layout

One repository. The Node packages (`services/portal`, `frontend`, `e2e`) each have their own `package.json`, lockfile, Dockerfile and scripts; no workspace tooling ties them together. Shared things: the root compose files, the root Makefile, `scripts/`, `contracts/`, the OpenAPI documents the frontend client generator reads, and `services/portal/src/db/seed/manifest.json` (read by e2e).

```
frontend/                     React app: owner, clinic and admin portals, route-gated by role
e2e/                          Playwright, runs against the containerized stack
services/
  gateway/                    nginx: the single entry point, and the merged OpenAPI document (ADR 0029)
  portal/                     TypeScript, Fastify: the main api
  billing/                    .NET 10: price lists, invoices, payments (ADR 0016)
  campaigns/                  .NET 10: campaigns, deliveries, tracking, transactional email over SMTP (ADR 0026)
  insights/                   Python: no-show risk, weight trends, forecasts, retention, records import (ADR 0017)
  documents/                  Python: pet and visit files, letterheads, PDF invoices and visit reports (ADR 0020)
  libraries/                  code the services share: PetPortal.* .NET libraries and the petportal-service Python library
contracts/events/             JSON Schemas of every CloudEvent, with examples
deploy/
  k8s/                        kustomize base, components and overlays (ADR 0018)
  podman/                     one pod for `podman kube play`
  telemetry/                  collector, Tempo, Loki, Prometheus and Grafana configuration
tools/
  seedgen/                    Python generator of the bulk seed data and the services' demo plans
  meddata/                    Python builder of the medication index from the UK VMD product database
  demo-assets/                the sample referral letter for records import
scripts/
  audit.sh                    mechanical rule checks (section 20)
  check-components.mjs        frontend folder-structure check (section 18.1)
  seed-report.py              what each seeded clinic and account holds in the running databases
docker-compose.yml            db, Kafka, Mailpit, services, local models, api, web, dev containers, tools
docker-compose.dev.yml        override: bind mounts and watch mode for the dev api and web
docker-compose.serve.yml      override: production images for `make serve`
docker-compose.test.yml       override: test db, backend test runner, e2e and platform e2e stacks
docker-compose.{openrouter,demo,telemetry,errors}.yml   optional overrides
Makefile                      every supported command
docs/adr/                     architecture decision records
```

```
services/portal/
  src/
    features/                 one folder per feature: auth, administrators, clinics, clients, pets (owner and
                              staff routes), appointments, records, medications, messaging, notifications,
                              assistant, admin, analytics, briefing, campaigns, internal (service-token
                              endpoints), demo, platform-events, meta
      <feature>/
        <feature>.controller.ts   routes; pets also has patients.controller.ts
        <feature>.service.ts      business rules
        <feature>.schema.ts       TypeBox request and response schemas
        <table>.repository.ts     one repository per aggregate, with its interface in the same file
        agents/                   the feature's AI agents, each prompt (*.md) next to its agent
    jobs/
      scheduler.ts            node-cron registration
      run.ts                  CLI: run one job by name
      vaccination-reminders.job.ts, appointment-reminders.job.ts
      event-platform.ts       Kafka topics, outbox relay start, consumer of billing, insights and campaigns events
      outbox-relay.job.ts
    db/
      schema/                 one file per table group, re-exported from index.ts
      migrations/             generated by drizzle-kit plus custom SQL, committed
      connection.ts, migrate.ts, scoped.ts (clinic scoping for repositories)
      seed/
        index.ts              seed runner, idempotent, refuses NODE_ENV=production
        manifest.json         fixed ids and credentials (section 16)
        generated.json        bulk data written by tools/seedgen
        medications.json      the medication index written by tools/meddata
        data/                 one file per table or group
    common/
      config.ts, time.ts, timezone.ts, vocabulary.ts (every enumeration), schema.ts (shared TypeBox types)
      booking.ts, notify-text.ts
      auth/                   JWT plugin, requireRole preHandler, token service, actor, passwords, invite tokens
      http/                   errors, validation, OpenAPI helpers, request context, uploads, images, client IP
      limits/                 sliding window, active users
      observability/          logger, metrics, tracing, error tracking
      clients/                billing and insights service-token HTTP clients
      events/kafka.ts
      realtime/               publisher interface, Socket.IO publisher, socket plugin
      ai/
        provider.ts           ModelProvider interface
        create-provider.ts
        budgeted.provider.ts  demo-mode AI budgets
        providers/            fake.provider.ts, openai-compatible.provider.ts
        embeddings.ts, retrieval.ts, prompt.ts, json.ts
    app.ts                    buildDeps() + buildApp()
    server.ts                 listen, graceful shutdown
    telemetry.ts              OpenTelemetry bootstrap, loaded with --import
    openapi-export.ts
  test/
    fakes/                    in-memory repositories, FakeClock, FakePublisher
    integration/              one file per area, plus sockets and realtime fan-out
    helpers/                  build app, seed subset, auth tokens, database reset
  openapi.json                exported by `make openapi`, committed
```

```
frontend/
  src/
    main.tsx                  the only .tsx outside a component folder
    app/
      theme.ts                createTheme({ cssVariables: true, ... }); the only place theme values live
      global.css              fonts and the few global rules; the only CSS file without a component
      App/, Providers/        QueryClient, ThemeProvider, CssBaseline, StyledEngineProvider injectFirst
      Router/                 routes, RoleGate/, ManagerGate/
    pages/                    public pages: ClinicLoginPage, OwnerLoginPage, RegisterPage, ActivatePage,
                              AdminLoginPage, SignupPage, DemoStartPage, HowDemoWorksPage, AiFeaturesPage,
                              PrivacyPage, NotFoundPage
    portals/
      owner/                  OwnerShell, routes.ts, pages (Home, Pets, PetDetail, Appointments, BookAppointment,
                              Invoices, InvoiceDetail, Messages, Assistant, Account), components/, lib/
      vet/                    VetShell, routes.ts, pages (Today, Schedule, Appointment, Inbox, Patients,
                              PatientDetail, Billing, ClinicSettings), components/, lib/
      admin/                  AdminShell, routes.ts, pages (Overview, Clinics, ClinicDetail, Knowledge,
                              ArticleEditor, Analytics, Campaigns, CampaignEditor, CampaignDetail,
                              Administrators), components/ (charts)
    components/               shared components (AppShell, NotificationBell, FormSheet, SaveBar, DataTable,
                              PageHeader, ObjectHeader, MessagingWorkspace, PortalTour, DemoBanner, ...)
    api/
      generated/              Hey API output from the merged gateway document: types.gen.ts, sdk.gen.ts,
                              @tanstack/react-query.gen.ts, zod.gen.ts, msw.gen.ts, @faker-js/;
                              committed, never edited
      clientConfig.ts         the generated client's runtime config: credentials and authFetch
      authFetch.ts            bearer token, one refresh and retry after a 401
      problems.ts             recognises the ProblemDetails a failed call throws
      queryClient.ts          the query client; a successful mutation refreshes the data on screen
    auth/                     store.ts (access token in memory, refresh via cookie), useAuth.ts
    realtime/                 socket.ts, useNotifications.ts, notificationLink.ts
    lib/                      pure helpers (ids, pets, clinic, regional formats, records, tours, ...)
  Dockerfile                  build stage → nginx:alpine
  nginx.conf                  serves the built files only
```

```
e2e/
  tests/
    auth/ owner/ vet/ admin/ messaging/ notifications/ demo/   user flows
    api/                      direct API tests (status machine, authorization matrix, clinic isolation)
    a11y/                     axe checks on every page
    layout/                   the geometry gate: pages and overlays at desktop and phone size
    phone/                    phone navigation and demo layout
    visual/                   screenshot comparisons at 1440 and 390 px
    platform/                 full-platform flows through Kafka and the services
  fixtures/                   seed manifest accessors, login helpers, page list, Mailpit and API helpers
  tour/                       `make ui-tour` screenshot walker
  playwright.config.ts
  Dockerfile                  from mcr.microsoft.com/playwright
```

---

## 4. Feature Rules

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
| `db/` | Drizzle schema, migrations, seed, connection | `common/config`, `common/http/errors`, `common/time`, `common/vocabulary` (the migrate CLI also the logger; the seed also the logger, validation, notification text and `common/ai` for embeddings) | import features or jobs |
| `common/` | cross-cutting: config, errors, logger, auth, clock, realtime, events, ai, enumerations | nothing outside `common/` | import features, `db/` or jobs |

Between features, only repositories, schemas and exported types cross: a service that needs pets,
users or clinics receives those repositories in its constructor. `NotificationsService` is the single
service other features may call.

`services/portal/.dependency-cruiser.cjs` encodes these rules and forbids circular imports. `make depcruise` fails on any violation and is part of `make check`.

---|---|---|---|
| `controllers/` | route registration, schema binding, auth preHandlers, mapping service results to HTTP | `services`, `schemas`, `common` | touch `domain/` or `jobs/`, contain business rules, catch errors |
| `jobs/` | scheduled entry points, the event platform | `services`, `common`, `domain/repositories` | import controllers or schemas, touch the rest of `domain/` |
| `services/` | business rules, orchestration, authorization decisions (not role gating), AI agent invocation, notification emission | `domain/repositories` and `domain/schema` types, `common`, `services/notifications.service.ts` | import Fastify, controllers or jobs, import any other service |
| `domain/` | Drizzle schema, repositories, migrations, seed | `common/config`, `common/errors`, `common/time` (the migrate CLI also the logger; the seed also the logger, validation, notification text and `common/ai` for embeddings) | import services or controllers |
| `schemas/` | TypeBox request/response types | `common` | import anything else |
| `common/` | cross-cutting: config, errors, logger, auth, clock, realtime, events, ai | nothing above it | import controllers/services/domain/jobs |

`services/portal/.dependency-cruiser.cjs` encodes these rules and forbids circular imports. `make depcruise` fails on any violation and is part of `make check`.

Cross-entity logic (appointments need pets, users, clinics) goes through the **service**, which receives every repository it needs in its constructor. `NotificationsService` is the single permitted service-to-service dependency.

---

## 5. Dependency Injection

Manual, in `app.ts`. No container.

- `buildDeps(config, overrides)` creates the database client, the clock, the AI provider (wrapped in `BudgetedProvider` in demo mode), the token service, every repository and every service, and returns them. `overrides` replaces the clock, publisher, provider, any repository, the billing client or the insights client.
- `buildApp({ config, overrides, errorTracker, realtimeFanout })` registers the JWT, multipart, Socket.IO and Swagger plugins and the error handler, calls `buildDeps` with a `SocketIoPublisher`, registers `/health` and `/api/v1/health`, the demo guard (demo mode only) and one plugin per controller, then starts the event platform when `EVENTS_ENABLED=true` and the scheduler when `JOBS_ENABLED=true`.
- Every service and repository is a class taking its dependencies as constructor arguments. Repositories implement an interface declared in the same file (`export interface PetsRepo` + `export class PetsRepository implements PetsRepo`); services depend on the interface.
- `buildDeps` and `buildApp` are the only places where concrete classes are instantiated. The jobs CLI (`jobs/run.ts`) uses `buildDeps` without HTTP.
- Tests call `buildApp` with fakes injected through `overrides` (`FakeClock`, `FakeProvider`, `FakePublisher`, in-memory repositories).

---

## 6. Data Model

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
- `unique (clinic_id, email)`; partial `unique (email) where clinic_id is null` (admin accounts); partial `unique (email) where role = 'vet'` (vet emails are unique across clinics, ADR 0009).
- `is_admin` only on vets. A password is required unless the user is an owner who has not activated an invite yet.
- `token_version` increases on a password change, an invite activation and a change of admin access; refresh tokens carry it, so older sessions end.

### owners
`user_id fk users unique`, `clinic_id fk clinics`, `phone`.

### pets
`owner_id fk owners`, `clinic_id fk clinics`, `name`, `species enum('dog','cat','rabbit','bird','reptile','other')`, `breed nullable`, `sex enum('male','female','unknown')`, `birth_date date nullable`, `neutered bool`, `microchip nullable`, `archived_at nullable` (soft delete), `photo_updated_at nullable`. Microchip is `unique (clinic_id, microchip)`.

### pet_photos
One photo per pet, bytes in Postgres (ADR 0011): `pet_id`, `clinic_id`, `content_type`, `byte_size`, `data bytea`, `uploaded_by_user_id`.

### records
`pet_id fk pets`, `clinic_id fk clinics`, `author_user_id fk users`, `kind enum('weight','vaccination','medication','visit','note','lab','imaging','procedure','allergy')`, `occurred_at timestamptz`, `data jsonb` (shape per kind, validated by TypeBox in the service), `summary text nullable` (owner-facing plain language, AI-generated for `visit`). `record_explanations` caches the AI explanation of a record.

### appointments
`pet_id fk pets`, `clinic_id fk clinics`, `vet_user_id fk users`, `starts_at`, `ends_at`, `status enum('requested','confirmed','completed','cancelled','no_show')`, `reason`, `urgency enum('routine','soon','urgent') nullable` (from triage), `triage_note nullable`, `cancelled_by_user_id nullable`, `cancel_reason nullable`.

Constraint: `exclude using gist (vet_user_id with =, tstzrange(starts_at, ends_at) with &&) where (status in ('requested','confirmed'))`, so no overlapping bookings per vet.

### notifications
`clinic_id fk clinics`, `recipient_user_id fk users`, `kind enum` (section 12.4), `title`, `body`, `data jsonb` (ids and, for campaign messages, title, body and link), `dedupe_key text nullable unique`, `read_at nullable`. Index: `(recipient_user_id, read_at, created_at desc)`.

### conversations, messages, conversation_reads, message_attachments
Owner–clinic messaging (ADR 0024). A conversation has `clinic_id`, `owner_id`, optional `pet_id`, `subject`, `status open|closed`, `assigned_vet_user_id`, `last_message_at` and an AI `triage` (urgency, reason, suggested action). Messages have an author and a body; read markers are per user; image attachments are stored as re-encoded bytes.

### assistant_conversations, assistant_messages
Saved assistant chats per owner and pet, with citations and the suggested appointment.

### knowledge_articles, knowledge_chunks
Articles: `clinic_id nullable` (null = global), `title`, `body`, `species text[] nullable`, `published`. Chunks: `article_id`, `chunk_index`, `content`, `embedding vector(768)` with an `hnsw (embedding vector_cosine_ops)` index.

### medications
The UK VMD product index (ADR 0021): name, holder, active substances, target species, category, form, therapeutic group, controlled flag, SPC link, searched with full text and trigram.

### outbox_events, consumed_events
The transactional outbox (ADR 0015): `topic`, `message_key`, the CloudEvents `envelope`, `traceparent`, `published_at`, `attempts`, `last_error`, `dead_at`. `consumed_events` makes the API's Kafka consumer idempotent.

### demo_sandboxes, demo_sessions, demo_ip_usage, ai_usage, rate_limit_hits, socket_io_attachments
The sandbox pool and leases, per-session and per-IP-group AI counters (ADR 0023), AI calls and tokens per day and provider, sliding-window rate limits (failed logins, sign-ups), and the Socket.IO Postgres adapter's table.

---

## 7. Business Rules (live in services)

### Clinics & staff
- Admins create clinics; `POST /auth/signup` creates a clinic with its first vet as manager. Admins and clinic managers create staff; a vet email is unique across clinics, and adding a vet whose account was deactivated at the same clinic reactivates it.
- Managers (and admins) edit the clinic settings, including its portal name (slug), which stays unique, and the team. A vet edits their own profile. A clinic always keeps at least one manager.
- Deactivating a clinic deactivates its staff and owners, ends their sessions and cancels its open appointments. Deactivating a vet ends their sessions and cancels that vet's open appointments; owners are notified (`appointment.cancelled`).
- Every owner and vet action is confined to their own clinic. Services compare `clinicId` from the token with the target's `clinic_id` and throw `ForbiddenError` or `NotFoundError` on mismatch. The clinic is never taken from the request for owner and vet requests; admins pass it explicitly. Repositories for clinic-scoped tables take `clinicId` as the first argument on every read and write, except methods suffixed `AllClinics`, used by jobs (section 12.6).

### Owners and clients
- Owners register against a clinic (`clinicSlug`). The email must be unused within that clinic; the same email at another clinic is a different account.
- Clinic staff add clients; a client without portal access gets a one-time invite link valid for 7 days, and `POST /auth/activate` sets the password.
- An owner sees only their own pets, records, appointments, invoices, files, conversations and notifications.

### Pets
- A pet belongs to exactly one owner; its clinic is the owner's clinic, copied at creation, never changed. Staff add patients for clients of their clinic.
- Readable by the owner, any vet of the same clinic and admins. Archiving cancels the pet's future appointments. Microchip is unique within a clinic. `birth_date` cannot be in the future.
- Photos: JPEG, PNG, WebP or AVIF by magic bytes, at most 5 MB, re-encoded on the server; served with an ETag.

### Records
- Owners create `weight`, `medication`, `note` and `allergy`; vets create every kind. `occurred_at` cannot be in the future.
- `data` per kind: weight `{ kg > 0 }`; vaccination `{ vaccine, nextDueAt? }`; medication `{ name, dosage, durationDays? }`; visit `{ diagnosis, medications[], followUpAt? }`; note `{ text }`; lab `{ test, result, unit?, referenceRange?, flag? }`; imaging `{ modality, region, findings }`; procedure `{ procedure, notes? }`; allergy `{ substance, reaction?, severity }`.
- A visit record gets an owner-facing `summary` from `records.agent` on create; a failed summary leaves it null.
- A record created by a vet notifies the owner (`record.created`).

### Appointments
- Always at the pet's clinic. Owners book their own pets (`requested`); staff book a patient of their clinic (`confirmed`). The vet must be active staff of that clinic, the pet not archived, the clinic active.
- Inside the clinic's opening hours in its time zone; in the future; owners at least 1 hour ahead (staff have no lead time). Duration 15, 30 or 60 minutes. No overlap per vet (the database constraint enforces it; the service checks first for a clean error).
- Status transitions: `requested → confirmed | cancelled`, `confirmed → completed | cancelled | no_show`. Anything else is a `ConflictError`.
- Owners may cancel up to 2 hours before the start; staff and admins cancel any time with a reason. Only the assigned vet completes.
- An owner's booking runs `triage.agent` with an 8 s deadline; on failure the booking is saved without an urgency.

### Messaging
- Owners start conversations with their clinic; staff start them with a client. Staff close, reopen and assign conversations; a reply reopens a closed one. Images: JPEG, PNG, WebP or AVIF up to 5 MB, re-encoded.
- Every message pushes `message:new` to the owner and the clinic's vets; the other side gets a `message.received` notification. Read markers drive unread counts and read receipts.
- AI: a reply draft for staff, quick replies, and an inbox triage per conversation. In demo mode an owner's message gets a reply from the sandbox vet after a short delay.

### Notifications
- Persisted first, pushed second. Push is best-effort: a failed push is logged and never fails the originating request.
- The recipient is always derived server-side from the entity, never from the request.
- Reminders and event-driven notifications carry a `dedupe_key`; inserting a duplicate is a silent no-op.
- A user reads and marks only their own notifications.

### Assistant (owner portal)
- Scope is always `{ ownerId, petId }`. Retrieval includes the pet's 20 most recent records and knowledge chunks of the pet's clinic plus global ones, filtered by species; scope arguments are required at the type level. It also answers from the pet's invoices.
- The response includes `citations` and, when the model suggests a visit, `suggestedAppointment: { urgency, durationMinutes }`. Conversations are saved and can be deleted.
- Limit: `ASSISTANT_DAILY_LIMIT` (20) questions per owner per day, counted in memory per API process.

### Other AI features
Vet: pre-visit brief (reason, triage note, last records, due vaccinations, weight trend; not stored), patient synopsis, visit-notes structuring, note refinement, home-care instructions after a completed visit, record explanations. Owner: visit preparation (cached for a day), record explanations. Admin: knowledge article drafts, analytics questions (`analytics.agent` with read-only tools `countAppointments`, `noShowRate`, `appointmentsByVet`, `patientsByClinic`, `revenueProxy`, at most 5 tool calls), dashboard insights, weekly clinic briefings from billing and insights figures. Admins and managers: campaign drafts. Drafts (structured visit notes, refined notes, replies, home care, articles, campaigns) are saved only when a person accepts them.

### Demo
With `DEMO_MODE=true` (ADR 0023):
- `POST /demo/start` (Turnstile when configured, `DEMO_SESSIONS_PER_IP_HOUR` sessions per IP group per hour) leases the least recently used free sandbox clinic with `FOR UPDATE SKIP LOCKED` for `DEMO_LEASE_MINUTES` (120), sliding on every refresh, and signs the visitor in as the sandbox vet. `503` when every sandbox is leased. `POST /demo/switch` moves between the sandbox vet and owner; `POST /demo/end` hands the sandbox back.
- The demo guard ends requests of expired sessions and blocks password changes, role switches, clinic creation and deactivation, staff deactivation and manager changes for demo sessions.
- AI budgets per session, per IP group per day and globally per day (calls and dollars); a spent budget answers from the fake provider and says so.
- Sandbox users get a random password at every seed, so a sandbox is reachable only through a lease. `make demo-reset`, run by cron on the host at 03:00 UTC, rebuilds every sandbox.

---

## 8. Auth & Authorization

- Accounts are `(clinic, email)` pairs for owners, and globally unique emails for vets and admin accounts. The owner portal lives under `/portal/:clinicSlug/...`, the clinic portal under `/clinic/...`, the admin console under `/admin` (ADR 0009).
- `POST /auth/register` creates an owner in the named clinic. `POST /auth/signup` creates a clinic and its manager. `POST /auth/activate` sets a password from an invite. Vets are created by admins and managers; admin access is granted to vets by admins.
- `POST /auth/login` `{ clinicSlug?, email, password, as? }`. With `clinicSlug` it matches an owner of that clinic. Without it (clinic login at `/`, admin login at `/admin/login`) it matches an admin account, else a vet by email. Ten failed attempts per clinic and email within 15 minutes are refused with 429. Returns `{ accessToken }` (JWT, `JWT_ACCESS_TTL`, 1h) and sets a refresh cookie (`JWT_REFRESH_TTL`, 7d, httpOnly).
- `POST /auth/role` switches a vet who is also an administrator between the `vet` and `admin` role; the refresh token carries the active role.
- Access token: `{ sub, role, clinicId?, ver?, demo? }`. `clinicId` is present for owners and vets. Services call each other with a `service` role token.
- `requireRole(...)` is a Fastify preHandler used per route in controllers. Resource access (does this owner own this pet? is this pet in this vet's clinic?) is checked in the **service**. Every request and socket connection also checks that the account is still active (15 s cache).
- Socket.IO handshakes carry the same access token in `auth.token`.

---

## 9. Errors

`common/errors.ts` defines `AppError` and its subclasses: `NotFoundError` 404, `ValidationError` 400, `UnauthorizedError` 401 (`DemoSessionEndedError` is one), `ForbiddenError` 403, `ConflictError` 409, `RateLimitError` 429, `UpstreamError` 502, `BusyError` 503.

One error handler maps `AppError` to an RFC 9457 problem details body (`application/problem+json`: `type`, `title`, `status`, `detail`, `code`, optional `errors` of `{ path, message }`) with its status, the body every service sends (ADR 0029); Fastify validation errors to 400; JWT errors to 401; oversized uploads to 413; unique-constraint violations to 409; everything else to 500 with the message hidden, logged and reported to the error tracker. Services throw; controllers never catch.

---

## 10. API Surface (v1)

All routes under `/api/v1`. Every route declares request and response schemas, so `services/portal/openapi.json` is complete. The service APIs (`/api/billing`, `/api/campaigns`, `/api/insights`, `/api/documents`) are documented in their own OpenAPI documents and READMEs; `services/gateway/openapi.json` merges all five and the gateway serves it at `/api/openapi.json`.

```
GET    /health                                   public  { status, db }

POST   /auth/register | /auth/signup | /auth/activate | /auth/login | /auth/refresh | /auth/logout
POST   /auth/role                                vet ⇄ admin
GET    /me    PATCH /me    POST /me/password

POST   /clinics                                  admin
GET    /clinics/:slug                            public
PATCH  /clinics/:id                              admin, clinic manager
POST   /clinics/:id/deactivate                   admin
GET    /clinics/:slug/staff                      public → active vets
GET    /clinics/:id/team                         admin, clinic staff
POST   /clinics/:id/staff                        admin, clinic manager
PATCH  /clinics/:id/staff/:userId                admin, clinic manager, the vet themself
POST   /clinics/:id/staff/:userId/deactivate     admin, clinic manager
GET    /clinics/:slug/availability               public → free slots (vetUserId, date, durationMinutes)

GET    /clients    POST /clients    POST /clients/:id/invite             vet (own clinic); admin reads with ?clinicId
GET    /patients   POST /patients   GET /patients/:id   GET /patients/:id/synopsis
GET|PUT /patients/:id/photo                      vet (own clinic), admin with ?clinicId

GET    /pets   POST /pets   GET|PATCH|DELETE /pets/:id                    owner (own; DELETE archives)
GET|PUT|DELETE /pets/:id/photo                   owner (own)
GET    /pets/:id/records   POST /pets/:id/records   GET /records/:id
POST   /pets/:id/visit-notes/structure           vet → structured visit draft, not saved
POST   /pets/:id/notes/refine                    vet → refined note, not saved
GET    /pets/:id/records/:recordId/explanation   same readers as the pet
POST   /pets/:id/assistant                       owner (own) { question } → { answer, citations, suggestedAppointment? }
GET    /assistant/conversations   GET|DELETE /assistant/conversations/:id   owner

GET    /appointments   POST /appointments   GET /appointments/:id
POST   /appointments/:id/confirm | cancel | complete | no-show
GET    /appointments/:id/brief | synopsis        vet
GET    /appointments/:id/home-care/draft         vet
GET    /appointments/:id/prep                    owner, vet

GET    /conversations   POST /conversations   GET /conversations/unread-count
GET|PATCH /conversations/:id
GET    /conversations/:id/quick-replies
POST   /conversations/:id/messages | images | read | draft-reply
GET    /conversations/:id/attachments/:attachmentId

GET    /notifications   GET /notifications/unread-count
POST   /notifications/:id/read   POST /notifications/read-all

GET    /medications?q=                           vet, owner

GET    /admin/clinics
GET|POST /admin/knowledge   PATCH /admin/knowledge/:id   POST /admin/knowledge/draft
POST   /admin/ask                                { question } → { answer, toolCalls[] }
GET    /admin/analytics/dashboard | insights
GET    /admin/clinics/:id/briefing
GET|POST /admin/administrators   DELETE /admin/administrators/:id

POST   /campaigns/draft                          admin, clinic manager

GET    /demo/config   POST /demo/start | switch | end   GET /demo/session | scenarios | events
PUT    /demo/tutorial/:portal

POST   /internal/campaign-audience               service token
GET    /internal/users/:id/contact               service token
GET    /internal/appointments/:id/report-data    service token
```

Socket.IO (not part of OpenAPI):

```
WS     /socket.io                         handshake auth { token }
       server → client   notification:new          { notification }
       server → client   notification:unread-count { count }
       server → client   message:new               { conversationId }
       client → server   (none)
```

---

## 11. AI Layer (`common/ai/`)

### provider.ts

```ts
export interface ModelProvider {
  readonly name: 'fake' | 'openai-compatible' | 'openrouter'
  readonly retrievalMaxDistance: number
  readonly rerankMinScore?: number
  complete(request: { system; messages; tools?; json?; maxTokens?; timeoutMs? }): Promise<Completion>
  embed(texts: string[], purpose: 'query' | 'document'): Promise<number[][]>
  rerank?(query: string, documents: string[]): Promise<number[]>
}
```

`Completion` carries `text`, optional `toolCalls`, optional parsed `json`, and `usage`. `create-provider.ts` picks the adapter from `AI_PROVIDER`:

- **openai-compatible**: local models in Docker (`llm`, `embed`, `rerank` containers, ADR 0012) or any OpenAI-compatible server. Sends `reasoning_effort`, constrains JSON with `json_schema`, retries a truncated answer once with double the budget, sends assistant `tool_calls` back, aborts after `AI_TIMEOUT_MS`, prefixes embeddings for nomic-embed-text, and re-scores retrieval hits with the reranker.
- **openrouter**: OpenRouter with privacy routing, 768-dimension embeddings and no reranker; usage and cost are recorded per day in `ai_usage` (ADR 0022).
- **fake**: deterministic and offline. `embed` returns a vector derived from a hash of the text; `complete` returns scripted output per agent (for example the assistant answers `Scripted answer for: <question>` and suggests booking when the question contains "book"; triage marks reasons with "blood" or "breath" urgent). Used in all tests and in the e2e stacks.

In demo mode `BudgetedProvider` wraps the configured provider and answers from the fake one when a budget is spent.

### Agents

Each agent in `agents/` is a plain class taking `ModelProvider` in its constructor, with a prompt in `prompts/` and a TypeBox schema for its JSON output: assistant, triage, records (structure and summarize), analytics (with `tools/analytics.tools.ts`), reply, quick replies, inbox triage, synopsis, visit prep, home care, record explain, article draft, dashboard insights, briefing and campaign draft. No framework.

### retrieval.ts

`retrieve(provider, sources, { ownerId, petId, question, limit })` embeds the question, searches the knowledge chunks of the pet's clinic and global ones for the pet's species, re-ranks up to 12 candidates when a reranker is configured (otherwise filters by `retrievalMaxDistance`), and loads the pet's 20 most recent records. An embedding or rerank failure falls back instead of failing the request.

### Prompts and chunking
Prompts are Markdown files in `prompts/`, interpolated with a small `{{var}}` helper. Articles are chunked at about 200 tokens on paragraph boundaries in `embeddings.ts`; `make reindex-knowledge` re-embeds every article with the configured model.

---

## 12. Notifications, Real-time and Events

### 12.1 Scope
An inbox per user with real-time delivery, plus live updates of messaging conversations.

### 12.2 Transport
Socket.IO 4, attached to Fastify's HTTP server in `common/realtime/socket.plugin.ts`. The handshake verifies the access token and the account; each connection joins the room `user:{userId}`.

- One namespace (`/`). One room per user. Nothing else joins rooms.
- **Push-only.** The server emits; the client never emits. Every write goes through REST. On every `connect` the client refetches the list and unread count, which covers anything missed while disconnected.
- Token expiry: the client's `auth` is a function returning the current access token; on an unauthorized `connect_error` the client refreshes through REST and reconnects.
- Fan-out across API instances goes through the Socket.IO Postgres adapter (`socket_io_attachments`, ADR 0024). The production server enables it; tests run without it.

### 12.3 Publisher
`common/realtime/publisher.ts` declares `NotificationPublisher` with `publish(userId, event, payload)` and `disconnect(userId)`; `NoopPublisher` is used by the jobs CLI and unit tests, `SocketIoPublisher` emits to `user:{userId}`.

### 12.4 Kinds and triggers

| kind | recipient | trigger | dedupe_key |
|---|---|---|---|
| `appointment.requested` | assigned vet | owner books | — |
| `appointment.confirmed` | pet's owner (and the assigned vet when another vet booked) | staff confirm or book | — |
| `appointment.cancelled` | the other party | owner cancels → vet; staff cancel, vet or clinic deactivated → owner | — |
| `appointment.completed` | pet's owner | vet completes | — |
| `appointment.reminder` | pet's owner | job: confirmed appointment starts within `APPOINTMENT_REMINDER_HOURS` (24) | `appointment.reminder:{appointmentId}` |
| `vaccination.due` | pet's owner | job: vaccination `nextDueAt` within `VACCINATION_REMINDER_DAYS` (10) | `vaccination.due:{recordId}` |
| `record.created` | pet's owner | a vet adds a record | — |
| `message.received` | assigned vet or the owner | a message from the other side | — |
| `invoice.issued` | invoice's owner | billing event | `event:{eventId}` |
| `insight.weight_anomaly` | pet's owner | insights event | `event:{eventId}` |
| `insight.no_show_risk` | assigned vet | insights event | `event:{eventId}` |
| `campaign.message` | the delivery's user | campaigns event | `event:{eventId}` |

`data` holds ids (and, for campaign messages, title, body and link). The frontend maps kind and ids to a route (`realtime/notificationLink.ts`); the backend knows nothing about UI routes.

### 12.5 Service
`NotificationsService.notify(...)` inserts (a dedupe conflict returns silently), then publishes `notification:new` and `notification:unread-count`. A failure inside `notify` is logged and swallowed; it never fails the request. `list`, `unreadCount`, `markRead` and `markAllRead` serve the REST endpoints; `endSessions` disconnects deactivated users' sockets.

### 12.6 Jobs
`jobs/scheduler.ts` registers `node-cron` schedules when `JOBS_ENABLED=true` (the test runners and e2e APIs set it to false and seed their reminders directly).

| job | schedule | logic |
|---|---|---|
| `vaccination-reminders` | hourly | vaccinations due within the window, pet not archived, owner active → `vaccination.due` |
| `appointment-reminders` | every 15 min | confirmed appointments starting within the window → `appointment.reminder` |
| `event-retention` | daily 03:30 | deletes published outbox rows and consumed-event ids older than 7 days |
| `rate-limit-retention` | every 10 min | deletes expired rate-limit hits |

Each job runs on demand through `jobs/run.ts`: `make job-vaccination-reminders`, `make job-appointment-reminders`. Jobs are system-level and cross clinics; the repository methods they use are the only unscoped ones and are named with the suffix `AllClinics` (`findVaccinationsDueAllClinics`, `findConfirmedStartingAllClinics`). `scripts/audit.sh` fails if `AllClinics(` appears outside `jobs/` and `domain/repositories/`.

### 12.7 Frontend
- `realtime/socket.ts`: a `socket.io-client` singleton with `autoConnect: false` and an `auth` callback returning the current token; connected after login, disconnected on logout.
- `realtime/useNotifications.ts`: TanStack Query for the list and the unread count; socket listeners update the cache; `connect` invalidates both. Mark-read mutations call REST.
- `components/layout/AppShell/NotificationBell/`: MUI `IconButton` + `Badge` (hidden at 0) opening a `Menu` with `NotificationList/` → `NotificationItem/`. Clicking an item marks it read and navigates to `notificationLink(...)`; a campaign message records the click with the campaigns service first.
- `data-testid`: `notification-bell`, `notification-badge`, `notification-menu`, `notification-item`, `notification-mark-all-read`.

### 12.8 Proxying
The gateway (`services/gateway/gateway.conf`) routes `/api/billing/`, `/api/campaigns/`, `/api/insights/` and `/api/documents/` to their services, `/api/` to the API, `/socket.io/` to the API with WebSocket upgrade, and everything else to the web container. The Vite dev server proxies `/api` and `/socket.io` to the dev gateway. The browser talks to one origin, so CORS is never configured.

### 12.9 Tests
- Unit: `NotificationsService` with an in-memory repository and `FakePublisher` (dedupe, recipient checks, unread count); each emitting service asserts recipient and kind.
- Integration: `test/integration/sockets.test.ts` connects `socket.io-client` with a vet token, books as an owner and asserts `notification:new` arrives; a bad token is refused. `realtime-fanout.test.ts` covers delivery across two API instances.
- E2E (`tests/notifications/`): two browser contexts; the owner books and the vet's badge updates without a reload.

### 12.10 Events and services
- **Outbox.** Postgres triggers on appointments, records, pets, messages and notifications write CloudEvents 1.0 envelopes to `outbox_events` in the same transaction as the change, with the trace context. The relay (`OUTBOX_POLL_MS`, `OUTBOX_BATCH_SIZE`) publishes them to Kafka topics `petportal.appointments`, `petportal.records`, `petportal.pets`, `petportal.messages` and `petportal.notifications`, retrying and dead-lettering failed rows (ADR 0015).
- **Consumer.** The API (group `api`) consumes `petportal.billing`, `petportal.insights` and `petportal.campaigns` and turns them into notifications, idempotently through `consumed_events`.
- **Contracts.** Every event type has a JSON Schema in `contracts/events/`, validated by the tests of every language.
- **billing** builds invoices from completed visits and their records, keeps price lists per clinic, simulates payments and publishes `invoice.*` events.
- **insights** projects appointments and records into its own database and serves no-show risk, weight trends, demand forecasts, no-show statistics, retention and weekly anomalies; it imports records from an uploaded PDF with the local model and publishes insight events.
- **documents** owns pet and visit files (images, PDFs, DICOM with previews), clinic letterheads and templates, and renders PDF invoices and visit reports with Jinja and WeasyPrint.
- **campaigns** sends in-app messages and email to an audience of owners now or on a schedule, tracks deliveries, opens, clicks and unsubscribes, and sends transactional emails over SMTP. Every stack uses Mailpit as the SMTP server (`docs/email.md`).
- Every service validates the API-issued JWT (HS256) and has its own Postgres database; none reads another service's database.

---

## 13. Configuration

`common/config.ts` loads from the environment, validates with TypeBox at startup and exits with a readable message on failure. It is the only file that reads `process.env` (`scripts/audit.sh` enforces this).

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
DEMO_MODE, DEMO_LEASE_MINUTES, DEMO_SESSIONS_PER_IP_HOUR, DEMO_IP_SALT, DEMO_TRUST_CF_IP, DEMO_REPLY_DELAY_MS,
DEMO_AI_SESSION_CALLS, DEMO_AI_IP_DAILY_CALLS, DEMO_AI_DAILY_CALLS, DEMO_AI_DAILY_USD, TURNSTILE_SITE_KEY, TURNSTILE_SECRET
SENTRY_DSN, SENTRY_ENVIRONMENT, SENTRY_RELEASE, OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_SERVICE_NAME
```

`services/portal/.env.example` lists them with dev defaults (`AI_PROVIDER=openai-compatible` against the local model containers, `JOBS_ENABLED=true`, `EVENTS_ENABLED=true`). `make up` fails fast if `services/portal/.env` is missing. The root `.env` switches the compose overrides: `AI=openrouter`, `DEMO=1`, `TELEMETRY=1`, `ERRORS=1`.

---

## 14. Testing

### Unit (services, agents, jobs)
- File next to the subject: `services/appointments.service.test.ts`.
- Use `test/fakes/` in-memory repositories, `FakeClock`, `FakePublisher` and the `FakeProvider`.
- Every business rule in section 7 and every notification kind in section 12.4 has at least one test, named after the rule.

### Integration (controllers, sockets, events)
- `test/integration/*.test.ts` build the real app with real Postgres (`pet_portal_test` in the test compose override), real repositories, the fake provider and `JOBS_ENABLED=false`. Tables are truncated between tests; `test/helpers/seed.ts` loads the subset of the seed a test needs and `test/helpers/auth.ts` issues tokens per role and clinic.
- Every endpoint: a happy path, the declared error statuses, and a cross-clinic test (a vet or owner of clinic B gets 403/404 on a clinic A resource). Status, body shape and database side effects are asserted.
- Repositories have no dedicated tests; integration tests cover them.

### Frontend unit
Vitest + Testing Library in `frontend/`: forms, role gate, query hooks with MSW, the bell reacting to a mocked socket event. No snapshot tests.

### E2E
Playwright in `e2e/`, against the production images with the fake AI provider and demo mode on (`make test-e2e`). Projects: smoke, chromium, phone, a11y (axe), layout (the geometry gate at desktop and phone size, normal and 10% larger fonts) and visual (screenshot comparisons). `make test-e2e-platform` runs `tests/platform/` against the API, web, Kafka, billing, campaigns, Mailpit, insights and documents. Tests log in once per role and clinic and reuse storage state; API-only checks live in `tests/api/`. No `page.waitForTimeout`; locator assertions with timeouts.

### Services
Billing and campaigns: xUnit with Testcontainers and coverlet. Insights, documents, shared, seedgen and meddata: pytest, ruff and `mypy --strict`. `make coverage` enforces minimum coverage in every package.

### Static checks and commands
`make check` = typecheck (all three Node packages) + lint + depcruise + `scripts/check-components.mjs` + `scripts/audit.sh` + backend unit tests + frontend unit tests. The pre-push hook (`make hooks` once per clone) runs `make check` and `make test-e2e-layout`. Other commands: `make test`, `make test-int`, `make test-web`, `make test-e2e`, `make test-e2e-platform`, `make test-all`, `make kube-check`. Package scripts run only inside containers.

---

## 15. Migrations

- Edit `db/schema/*.ts` → `make generate` → review the SQL in `db/migrations/` → commit both. SQL Drizzle cannot express (extensions, the exclusion constraint, partial indexes, outbox triggers) is added to the generated migration.
- `make migrate` applies them (`db/migrate.ts`, programmatic Drizzle migrator). Never on app boot.
- Never edit a committed migration. Add a new one.
- The services run their own migrations (EF Core for billing and campaigns, Alembic for insights and documents) when they start.
- Seeding is separate (section 16). `make reset` drops the volumes, starts the database, migrates and seeds.

---

## 16. Seed Data & Test Credentials

### 16.1 Rules
- `make seed` is idempotent: it truncates every table except the migrations table and reloads everything. It refuses to run when `NODE_ENV=production`.
- Fixed UUIDs and credentials live in `services/portal/src/db/seed/manifest.json`. The seed runner reads it; e2e mounts the same file read-only at `/app/seed-manifest.json` and reads it through `e2e/fixtures/seed.ts`.
- Bulk data (`generated.json`) comes from `tools/seedgen` (`make seedgen`): two more showcase clinics, a year of history around a fixed anchor day shifted to the seed date, conversations, saved assistant chats, and 10 demo sandbox clinics. The services' demo plans (campaigns, billing, documents) come from the same generator; `make seed-campaigns` and `make seed-documents` load them into the running services.
- All seeded passwords are `Passw0rd!`, except the sandbox users, who get a random password at every seed.

### 16.2 Fixed id scheme
Valid v4-format UUIDs with a readable tail: `00000000-0000-4000-8000-TTTT0000NNNN`, where `TTTT` is the table code and `NNNN` the row number. Generated rows use the same table code followed by a non-zero digit.

| table | TTTT |
|---|---|
| clinics | 0001 |
| users | 0002 |
| owners | 0003 |
| pets | 0004 |
| records | 0005 |
| appointments | 0006 |
| knowledge_articles | 0007 |
| notifications | 0008 |

### 16.3 Test credentials

Dev app (`make up`): web at `http://localhost:7401`, API at `http://localhost:7402`. Production images (`make serve`): web at `http://localhost:7400`, API proxied under it. Both run at once on the same database, Kafka and services.

| # | Role | Clinic | Email | Login URL | Lands on |
|---|---|---|---|---|---|
| 1 | admin | — | `admin@test.com` | `/admin/login` | `/admin/clinics` |
| 2 | vet, manager, administrator | north-paws | `ann.james@test.com` | `/` | `/clinic/today` |
| 3 | vet | north-paws | `ben.carter@test.com` | `/` | `/clinic/today` |
| 4 | vet, manager | south-tails | `william.clark@test.com` | `/` | `/clinic/today` |
| 5 | vet | south-tails | `laura.miller@test.com` | `/` | `/clinic/today` |
| 6 | owner | north-paws | `mia.walker@test.com` | `/portal/north-paws` | `/portal/north-paws/home` |
| 7 | owner | north-paws | `sam.rivers@test.com` | `/portal/north-paws` | `/portal/north-paws/home` |
| 8 | owner | south-tails | `noah.reed@test.com` | `/portal/south-tails` | `/portal/south-tails/home` |
| 9 | owner | south-tails | `sam.rivers@test.com` | `/portal/south-tails` | `/portal/south-tails/home` |

Rows 7 and 9 are the same email at two clinics: two accounts, two different pets. Logging in at `/portal/north-paws` with Sam's credentials never shows Biscuit (south-tails), and vice versa.

The fixed seed alone (without the bulk data) leaves these unread counts: #2 → 1, #4 → 1, #6 → 1, #8 → 1, everyone else → 0.

The demo is entered through "Open the demo" (`/demo`), which leases a sandbox (section 7, Demo).

### 16.4 Fixed seed contents

**Clinics**
- `north-paws`: North Paws Veterinary Clinic, 12 Birch Street, `Europe/Berlin`, Mon–Fri 08:00–18:00, Sat 09:00–13:00, Sun closed.
- `south-tails`: South Tails Animal Hospital, 8 Harbor Road, `America/New_York`, Mon–Fri 09:00–17:00, Sat–Sun closed.

**Users**: the admin; Dr. Ann James (`general`, `surgery`); Dr. Ben Carter (`dentistry`); Dr. William Clark (`general`); Dr. Laura Miller (`exotics`); Mia Walker; Sam Rivers (north-paws); Noah Reed; Sam Rivers (south-tails). One `owners` row per owner user with a phone number.

**Pets**
| name | species | breed | sex | born | neutered | microchip | owner | clinic |
|---|---|---|---|---|---|---|---|---|
| Max | dog | Labrador Retriever | male | 2019-05-14 | yes | 985112000000001 | Mia | north-paws |
| Luna | cat | European Shorthair | female | 2021-09-02 | yes | 985112000000002 | Sam (north) | north-paws |
| Rocky | dog | Beagle | male | 2017-02-20 | no | 985112000000003 | Noah | south-tails |
| Biscuit | rabbit | Holland Lop | female | 2023-03-30 | no | — | Sam (south) | south-tails |

**Records**
- Max: four weights (30.2 to 32.5 kg over 90 days); Rabies vaccination due in 5 days; DHPP due in 65 days; a visit 14 days ago (author Ann) with diagnosis "Mild otitis externa", ear drops and a follow-up, and an owner summary; a note by Mia.
- Luna: weight 4.1 kg; FVRCP due in 120 days; Rabies due in 9 days.
- Rocky: weight 12.4 kg; Rabies due in 8 days; a visit 40 days ago with a summary.
- Biscuit: weight 1.6 kg; a note by Sam.

**Appointments** (clinic-local times, snapped to opening hours)
| pet | vet | status | when | duration | reason | urgency |
|---|---|---|---|---|---|---|
| Max | Ann | requested | next business day 10:00 | 30 | Follow-up on ear infection | soon |
| Luna | Ben | confirmed | +3 business days 11:30 | 30 | Annual check-up | routine |
| Max | Ann | completed | −14d 10:00 | 30 | Ear scratching | — |
| Luna | Ann | cancelled by Sam ("Travelling") | −5d 09:00 | 15 | Nail trim | — |
| Max | Ben | no_show | −21d 14:00 | 30 | Dental check | — |
| Rocky | William | requested | next business day 09:30 | 15 | Rabies booster | routine |
| Biscuit | Laura | confirmed | +2 business days 14:00 | 60 | Dental check | routine |
| Rocky | William | completed | −40d 11:00 | 30 | Limping | — |

**Knowledge articles**: eleven published articles of general care information: "Caring for your dog's ears" (north-paws), "Rabbit dental health basics" (south-tails), and nine global ones (vaccination schedules, poisonous foods, vomiting and diarrhoea, parasites, healthy weight, exercise, urinary problems in cats, after surgery, gut stasis in rabbits). Chunks and embeddings come from the configured provider at seed time.

**Notifications**
| recipient | kind | about | read |
|---|---|---|---|
| Ann | appointment.requested | Max follow-up | no |
| William | appointment.requested | Rocky rabies booster | no |
| Mia | vaccination.due | Max Rabies | no |
| Noah | vaccination.due | Rocky Rabies | no |
| Sam (north) | appointment.confirmed | Luna check-up | yes |
| Mia | appointment.completed | Max ear visit | yes |
| Sam (north) | appointment.reminder | Luna check-up | yes |

---

## 17. Backend Conventions

- Files: `kebab-case.ts`. Classes: `PascalCase`. Suffix by layer: `.controller.ts`, `.service.ts`, `.repository.ts`, `.schema.ts`, `.agent.ts`, `.job.ts`.
- Controllers export a function taking their services and returning a Fastify plugin.
- Services return domain objects or throw `AppError`. Never `{ ok, error }` unions.
- Repositories return rows typed by Drizzle `$inferSelect` and take `$inferInsert` for writes. No business logic. Clinic-scoped methods take `clinicId` first.
- IDs are UUID strings everywhere. Dates are `Date` in code, ISO strings on the wire.
- No `any`. No default exports. No `console.log` (use the logger). No `process.env` outside `common/config.ts`. No comments at all (ADR 0013; ESLint `local/no-comments`, Stylelint, `scripts/audit.sh`).

---

## 18. Frontend Rules

Enforced by ESLint, Stylelint and `scripts/check-components.mjs`, all part of `make check`.

### 18.1 Component folders
1. Every React component lives in its own folder named after it, containing `Name.tsx` (a named export, one component per file), `Name.css` (always present), `index.ts` (`export { Name } from './Name';` and nothing else) and optionally `Name.test.tsx`. Module-level values the component uses (label maps, option lists, field lists, limits) go in `Name.constants.ts`, and plain functions it uses (form converters, formatters, mappers) in `Name.helpers.ts`, and hooks that belong to it in `Name.hooks.ts`; the `.tsx` holds the component and nothing else at the top level. `scripts/check-components.mjs` rejects any other file name in a component folder, and the ESLint rule `local/only-the-component` rejects anything but the component at the top level of a `.tsx`.
2. A sub-component used only by one component is a folder nested inside it. Components shared within one portal go in `portals/<portal>/components/`, those used only by the public pages in `pages/components/`. Components shared across portals go in `src/components/<group>/`, where the group says what they are about: `ui`, `layout`, `auth`, `account`, `pets`, `records`, `appointments`, `messaging`, `files`, `team`. `scripts/check-components.mjs` fails when a shared component has fewer than two users, when one portal is its only user, or when `src/components` holds anything but the groups.
3. `.tsx` is reserved for components. Hooks, stores, API modules and utilities are `.ts`. The only `.tsx` outside a component folder is `src/main.tsx`.
4. Imports go through the folder: `import { PetCard } from './PetCard'`.
5. Pages and shells are components too.
6. `scripts/check-components.mjs` fails if a `.tsx` file is not named after its folder, a component folder lacks `Name.css` or `index.ts`, `index.ts` exports anything else, a folder holds more than one non-test `.tsx`, or a `.css` file has no sibling component (except `app/global.css`).

### 18.2 MUI
7. Every UI element is an MUI v7 component imported by path (`import Button from '@mui/material/Button'`); barrel imports are rejected. Raw HTML only for structural wrappers and text inside `Typography`.
8. Variant props (`variant`, `color`, `size`, `fullWidth`...) are fine; the style escape hatches in 18.3 are not.
9. The theme is created once in `app/theme.ts` with `cssVariables: true`: Figtree, 15px base, `body1` 15px/1.55, headings 16–26px at weight 600, sentence-case buttons; component overrides keep tables, inputs, chips and alerts on the same scale (ADRs 0010, 0014). `Providers` wraps the app in `StyledEngineProvider injectFirst`, so component CSS files override MUI defaults at equal specificity without `!important`.

### 18.3 Styling
10. **No `sx`. No `style`. No `styled()`. No emotion. No CSS-in-JS. No inline `<style>`.** ESLint rejects them.
11. All styling lives in the component's CSS file, imported at the top of the component: `import './Name.css'`. Plain CSS, global scope, no CSS modules, no preprocessor.
12. The component's root element carries the component name in kebab-case; inner elements carry short descriptive names.
13. Every rule is nested under the root class with native CSS nesting.
14. Conditional classes are composed with `clsx`.
15. Palette and shape come from MUI's CSS variables (`var(--mui-palette-primary-main)`). No hex colours in component CSS.
16. Responsive rules are media queries in the same CSS file. Every page works at 390 px: below 720 px the `AppShell` sidebar becomes a drawer opened from a top bar, forms open as full-screen `FormSheet` pages, tables sit in a `TableContainer` with the global `table-scroll` class, and running text is capped at 72ch (`.measure`).

### 18.4 Data and state
17. Components call the generated TanStack Query options and mutations (`api/generated/@tanstack/react-query.gen.ts`) with `useQuery` and `useMutation`, and the generated SDK for one-off calls. Nothing calls `fetch` for api data; `scripts/audit.sh` fails on `fetch(` outside `src/api/` (the sample-letter loader in `lib/demoAssets.ts` reads a static file). Types of api data come only from `api/generated`; every other type lives in a `.types.ts` file next to its module (ESLint enforces it).
18. Server state lives in TanStack Query, auth in `auth/store.ts`, everything else in local component state.
19. Forms: react-hook-form with MUI inputs, validated against the generated Zod schema of their request body (`lib/bodyResolver.ts`). The API is the authority: the `errors` of a problem response are shown field by field. Settings forms use the `SaveBar` (dirty tracking, discard, a guard when leaving with unsaved changes).
20. Every page renders `LoadingState` while pending and `ErrorState` on error.

### 18.5 Testability
21. `data-testid` on every page root (`{page}-page`), every shell root (`owner-shell`, `vet-shell`, `admin-shell`), every interactive element (`{action}-button`, `{field}-input`, `{name}-select`), every list item (`{entity}-item`) and the notification elements in 12.7. Kebab-case, stable, never derived from display text.
22. A component with logic has a unit test.
23. A new page gets a line in `e2e/fixtures/pages.ts` and a new overlay, sheet, menu or tour step a line in `e2e/tests/layout/overlays.spec.ts`, so the geometry gate covers it.

### 18.6 Routing
24. Public routes: `/` (clinic login), `/admin/login`, `/signup`, `/privacy`, `/demo`, `/demo/how-it-works`, `/demo/ai`, `/portal/:clinicSlug` (owner login), `/portal/:clinicSlug/register`, `/portal/:clinicSlug/activate`. Portals: `/portal/:clinicSlug/*`, `/clinic/*` (campaign routes behind `ManagerGate`), `/admin/*`. Entity ids in routes and `petId` query params are `short-uuid` ids (`lib/ids.ts`: `toShortId`, `toUuid`; a raw UUID is accepted too). The API only receives UUIDs (ADR 0010).
25. `RoleGate` reads the role and clinic from the session. No session → that portal's login. Wrong role → the user's home, or a role switch when the account holds the role. An owner portal slug that does not match the session's clinic → logout.

### 18.7 ESLint rules (frontend `eslint.config.js`)
```js
'no-restricted-syntax': ['error',
  { selector: "JSXAttribute[name.name='sx']",    message: 'No sx. Put styles in the component CSS file.' },
  { selector: "JSXAttribute[name.name='style']", message: 'No inline styles. Put styles in the component CSS file.' },
  { selector: "ImportDeclaration[source.value='@mui/material']", message: 'Import MUI components by path.' },
],
'no-restricted-imports': ['error', { paths: [
  { name: '@mui/material/styles', importNames: ['styled'], message: 'No styled(). Use CSS files.' },
  { name: '@mui/system', message: 'No sx/system styling. Use CSS files.' },
  { name: '@emotion/styled', message: 'No emotion. Use CSS files.' },
  { name: '@emotion/react', message: 'No emotion. Use CSS files.' },
]}],
'import/no-default-export': 'error',
```

---

## 19. Containerization and Commands

Nothing is run on the host except `docker`, `docker compose`, `make` and `git`. No local Node, pnpm, Playwright or Postgres. If a command cannot be run through `make`, it is not a supported command.

### Images
- **Backend** (`services/portal/Dockerfile`): `base` → `deps` → `dev` (source bind-mounted, `tsx watch` with the inspector on 9229) and `build` → `runtime` (`node:24-alpine`, non-root, `node --import ./dist/telemetry.js dist/server.js`, health check on `/health`).
- **Frontend** (`frontend/Dockerfile`): `deps` → `dev` (Vite) and `build` → `runtime` (`nginx:alpine` serving the built files).
- **Gateway** (`services/gateway/Dockerfile`): `nginx:alpine` with `gateway.conf` and the merged document; upstreams come from environment variables and resolve per request.
- **E2E** (`e2e/Dockerfile`): the Playwright image, `pnpm playwright test`, reports in the bind-mounted `e2e/report/`.
- Billing and campaigns build from `services/<name>/src/<Name>.Api/Dockerfile`, insights and documents from `services/<name>/Dockerfile`.

### Compose
- `docker-compose.yml`: `db` (pgvector, host port 7410), `kafka` (7411) and `kafka-ui` (7412), `mailpit` (SMTP 7421, UI 7420), `billing`, `campaigns`, `insights`, `documents` (profile `platform`); `llm`, `embed`, `rerank` (llama.cpp, 7430–7432, profile `ai`); `api`, `web` and `gateway` (runtime images, the gateway on `WEB_PORT`, 7400); `api-dev`, `gateway-dev`, `web-dev` and the contract watchers (profile `dev`); `migrate`, `seed`, `tools` (profile `tools`). Ports bind to `BIND_ADDR` (127.0.0.1 by default). `node_modules` lives in named volumes, never bind-mounted from the host.
- `docker-compose.dev.yml`: bind mounts and watch mode; dev API on host port 7402 (inspector 7403), dev web on 7401.
- `docker-compose.serve.yml`: production images for `make serve`, the gateway on `0.0.0.0:WEB_PORT`.
- `docker-compose.test.yml`: `db-test` on tmpfs, `backend-test`, the e2e stack (`api-e2e`, `web-e2e`, `gateway-e2e`, `e2e`) and the platform stack (`*-e2e` services, a stub model server, `e2e-platform`).
- `docker-compose.openrouter.yml`, `docker-compose.demo.yml`, `docker-compose.telemetry.yml` (collector, Tempo, Loki, Prometheus, Grafana on 7440), `docker-compose.errors.yml` (GlitchTip on 7450): added by the Makefile from the root `.env` switches.

### Makefile
```
up / serve / serve-app / down / dev-stop     dev app next to the production images; serve on the tailnet
reset / migrate / generate / seed            database lifecycle
logs / shell-api / shell-web / build / ai-up / ai-down
contract / contract-check / openapi / client (openapi-check, client-check and campaigns-openapi are aliases)
job-vaccination-reminders / job-appointment-reminders / reindex-knowledge
test / test-int / test-web / test-e2e / test-e2e-platform / test-e2e-layout / test-e2e-snapshots / test-all
typecheck / lint / depcruise / components / audit / check / format / coverage / hooks / ui-tour
demo-reset / seed-campaigns / seed-documents / seed-report / mail / mail-clear / demo-assets
seedgen / seedgen-check / meddata / meddata-check
prod-build / kube-images / kube-check / kube-up / kube-down / podman-images / podman-up / podman-down
lock / lock-api / lock-web / lock-e2e / clean-deps
```

`make help` prints every target with its description. `make up` starts the shared services only if they are not running. Restart the API or web of the running production stack with `make serve-app`, which keeps the AI, demo, telemetry and errors overrides.

### Client generation contract
`services/portal/openapi.json`, the four service OpenAPI documents and `frontend/src/api/generated` are committed. `make contract` exports the five documents in containers and regenerates the client with Hey API; `make contract-check` does the same and fails when anything differs, as the first step of `make check`. During `make up`, `openapi-watch` rewrites `services/portal/openapi.json` on every api save and `client-watch` regenerates the portal client from it. ADR 0028.

### Kubernetes and Podman
`deploy/k8s` (kustomize) runs the stack in a kind cluster with ingress-nginx (`make kube-up`, `http://petportal.localtest.me:18080`); `make kube-check` renders and validates the overlays. `deploy/podman` runs it as one pod with `podman kube play` (`make podman-up`, `http://localhost:8088`). ADR 0018.

### Debugging inside the container
API: the dev target runs `tsx watch --inspect=0.0.0.0:9229`; published on 127.0.0.1:7403; attach with `localRoot: ${workspaceFolder}/services/portal/src`, `remoteRoot: /app/src`. Frontend: browser devtools against Vite on `:7401`. Playwright: traces and reports in `e2e/report/`.

---

## 20. Rules

- Never run `node`, `pnpm`, `npx`, `playwright` or `psql` on the host; every command goes through `make`.
- Never edit a committed migration.
- Never accept `clinicId` from a request body or query for owner or vet routes; admin routes use the named `AdminClinicId` / `AdminArticleClinicId` schemas.
- Never catch errors in a controller.
- Never let a repository method on a clinic-scoped table omit `clinicId`, except `AllClinics` methods used by jobs.
- Never call another service from a service, except `NotificationsService`.
- Never call `fetch` or a generated client from a component.
- Never use `sx`, `style`, `styled()`, emotion, CSS modules or a CSS preprocessor.
- Never create a `.tsx` file outside a component folder, except `main.tsx`.
- Never mock the project's own modules in integration tests; use the real database and the fake provider and publisher.
- Never use `page.waitForTimeout` in e2e tests.
- Never leave `.only` or `.skip` in a test.
- Never write `TODO` or `FIXME` in code.
- Never hard-code a seed id, email or password outside `manifest.json`.

`scripts/audit.sh` checks what it can of this list mechanically: `sx=`/`style=` in `.tsx`; `fetch(` outside `frontend/src/api/`; `process.env` outside `common/config.ts`; `console.*` in `services/portal/src`; `: any`, `as any`, `as unknown as`; `AllClinics(` outside `jobs/` and `domain/repositories/`; `clinicId: Type.…` in a request schema; `.only(`/`.skip(` in tests; `TODO`/`FIXME`; `waitForTimeout(` in `e2e/`; and any comment in shell, Docker, compose, Makefile, env, nginx, Kubernetes, SQL migration or HTML files. It exits non-zero on any hit and prints file and line.
