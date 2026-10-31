# Pet Portal — Architecture & Build Specification

This document is the source of truth for building Pet Portal: backend, frontend, and end-to-end tests, in one repository, fully containerized, run locally only. It is written for an AI coding agent and for three human contributors with mixed backend experience. Follow it literally unless an ADR in `docs/adr/` overrides it.

**Reading order for the implementing agent:** section 22 (checklist) first, then 3, 4, 17, 18. Everything else is consulted per build step. Progress is tracked in `docs/PROGRESS.md` (format in section 22.1).

---

## 1. Purpose

A veterinary portal with three portals (owner, vet, admin) in one React app, sharing one backend API, with Playwright end-to-end coverage.

- **Clinics** are the tenant. A clinic has many staff (users with the `vet` role), many owners (users with the `owner` role), and many patients (pets). Owner and vet accounts exist only within a clinic: the same person with pets at two clinics has two separate accounts, one per clinic. A pet belongs to one owner and therefore to one clinic. There is no separate vet entity.
- **Owners** register with a clinic, add pets, keep records (weight, vaccinations, medications), book appointments with that clinic, and ask an AI assistant questions grounded in their pet's records and the clinic's knowledge base.
- **Vets** (clinic staff) manage their schedule, see pre-visit briefs, write visit notes that are turned into structured records, and manage the clinic's patients.
- **Admins** manage clinics and their staff, and ask natural-language questions over clinic data.
- **Everyone** has an in-app notification inbox with real-time delivery: a vet sees a bell light up when an owner books; an owner is told when a vaccination is due within 10 days (section 12).

Secondary purpose: a teaching codebase. Conventional layering, explicit over clever, every pattern used at most once per concept.

---

## 2. Stack

| Concern | Choice | Notes |
|---|---|---|
| Runtime | Node 24 LTS | ESM only |
| Language | TypeScript 5.x, `strict: true` | `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true` |
| HTTP | Fastify 5 | with `@fastify/type-provider-typebox` |
| Validation / OpenAPI | TypeBox + `@fastify/swagger` + `@fastify/swagger-ui` | schemas are the contract; OpenAPI generated, never hand-written |
| Database | PostgreSQL 16 + `pgvector` | single database |
| Data access | Drizzle ORM + `drizzle-kit` | migrations generated as SQL and committed |
| Auth | `@fastify/jwt` + bcrypt (argon2 acceptable) | role + clinic claims in token |
| Real-time | Socket.IO 4 (`socket.io` server, `socket.io-client`) | Node's counterpart to SignalR: rooms ≈ groups, automatic reconnection, WebSocket with long-polling fallback. Attached to Fastify's HTTP server. Push-only; see section 12 |
| Background jobs | `node-cron`, in-process | single API instance; see section 12.6 |
| Logging | Pino (Fastify default) | structured JSON, request id on every line |
| Tests | Vitest | unit + integration |
| E2E | Playwright | `e2e/` in the same repo, runs against the full containerized stack |
| Arch enforcement | `dependency-cruiser` | part of `make check` |
| Lint/format | ESLint 9 flat config + Prettier | frontend rules in section 18 are enforced by ESLint |
| Package manager | pnpm | |
| Containers | Docker + Docker Compose | **everything** runs in containers: API, Postgres, migrations, seed, tests, lint, typecheck, audits. No host Node required. See section 21 |
| AI provider | behind an interface; adapters: `fake`, `openai-compatible` | no vendor SDK outside `common/ai/providers/` |

Frontend: React 19, Vite, TypeScript, React Router, TanStack Query, MUI v7 (path imports, CSS-variables theme), react-hook-form, `openapi-typescript` + `openapi-fetch` for the generated client, `socket.io-client`, Vitest + Testing Library + MSW. The styling and folder rules in section 18 are mandatory.

Explicitly **not** used: NestJS, DI containers (Awilix, tsyringe, InversifyJS), MediatR-style buses, TypeORM/Prisma/Sequelize, any agent framework, separate vector database, GraphQL, microservices, monorepo workspace tooling (Turborepo, Nx, pnpm workspaces), CI/CD pipelines (everything runs locally for now), `sx`/`styled()`/emotion in application code, Redux or any global state library.

---

## 3. Repository Layout

One repository, three top-level packages. Each has its own `package.json`, lockfile, Dockerfile, and scripts; there is no workspace tooling tying them together. Shared things: the root compose files, the root Makefile, `scripts/`, `backend/openapi.json` (consumed by the frontend client generator), and `backend/src/domain/seed/manifest.json` (consumed by e2e).

```
pet-portal/
  backend/                    Fastify API
  frontend/                   React, three portals in one app, route-gated by role
  e2e/                        Playwright, runs against the full stack
  scripts/
    audit.sh                  mechanical rule checks (section 22.9), run in a container
    check-components.mjs      frontend folder-structure check (section 18.1)
  docker-compose.yml          db, api, web, migrate, seed, tools
  docker-compose.dev.yml      override: bind mounts + watch mode for api and web
  docker-compose.test.yml     override: test db, backend test runner, e2e stack
  Makefile                    every supported command
  docs/
    adr/
    PROGRESS.md               build-order checklist ticked by the implementing agent
  PET_PORTAL_ARCHITECTURE.md  this document
```

```
backend/
  src/
    controllers/
      auth.controller.ts
      owners.controller.ts
      pets.controller.ts
      patients.controller.ts    vet/admin view of pets
      records.controller.ts
      clinics.controller.ts     clinics + staff + availability
      appointments.controller.ts
      notifications.controller.ts
      assistant.controller.ts
      admin.controller.ts
    services/
      auth.service.ts
      owners.service.ts
      pets.service.ts
      records.service.ts
      clinics.service.ts
      appointments.service.ts
      notifications.service.ts  the only service other services may depend on
      assistant.service.ts
      admin.service.ts
    jobs/
      scheduler.ts              node-cron registration
      run.ts                    CLI: node dist/jobs/run.js <job-name>
      vaccination-reminders.job.ts
      appointment-reminders.job.ts
    domain/
      schema/
        index.ts                re-exports all tables
        clinics.ts
        users.ts                includes clinic_id for owners and vets
        owners.ts
        pets.ts
        records.ts
        appointments.ts
        notifications.ts
        knowledge.ts            articles + chunks/embeddings
      migrations/               generated by drizzle-kit, committed
      db.ts                     drizzle client factory
      migrate.ts                applies migrations (dev: tsx, prod: node dist)
      seed/
        index.ts                seed runner, idempotent, refuses NODE_ENV=production
        manifest.json           fixed ids + credentials; single source of truth (section 16)
        data/                   one file per table
      repositories/
        users.repository.ts
        owners.repository.ts
        clinics.repository.ts
        pets.repository.ts
        records.repository.ts
        appointments.repository.ts
        notifications.repository.ts
        knowledge.repository.ts
    schemas/
      common.schema.ts          Id, Pagination, ErrorResponse
      auth.schema.ts
      owners.schema.ts
      clinics.schema.ts         clinic, staff, availability
      pets.schema.ts
      records.schema.ts
      appointments.schema.ts
      notifications.schema.ts
      assistant.schema.ts
      admin.schema.ts
    common/
      config.ts
      errors.ts
      logger.ts
      auth.ts                   jwt plugin + requireRole preHandler + verifyToken()
      time.ts                   Clock interface + system clock
      realtime/
        publisher.ts            NotificationPublisher interface + NoopPublisher
        socket-io.publisher.ts  Socket.IO implementation
        socket.plugin.ts        attaches Socket.IO to app.server, JWT handshake, rooms
      ai/
        provider.ts             ModelProvider interface + createProvider(config)
        providers/
          fake.provider.ts      deterministic, scripted; used in dev without a key and in all tests
          openai-compatible.provider.ts
        embeddings.ts
        retrieval.ts
        agents/
          assistant.agent.ts
          triage.agent.ts
          records.agent.ts
          analytics.agent.ts
          tools/
            analytics.tools.ts
        prompts/
          *.md
    app.ts                      buildDeps() + buildApp()
    server.ts                   listen, graceful shutdown
  test/
    fakes/                      in-memory repositories, FakeClock, FakePublisher
    integration/                one file per controller + sockets.test.ts
    helpers/                    build app, seed subset, auth tokens
  drizzle.config.ts
  .dependency-cruiser.cjs
  Dockerfile
  .dockerignore
  .env.example
  package.json
  pnpm-lock.yaml
  tsconfig.json
  vitest.config.ts
  eslint.config.js
  openapi.json                  exported by `make openapi`, committed, consumed by frontend
```

```
frontend/
  src/
    main.tsx                    the only .tsx outside a component folder
    app/
      theme.ts                  createTheme({ cssVariables: true, ... }); the only place theme values live
      global.css                fonts + the few global rules; the only CSS file without a component
      App/                      App.tsx, App.css, index.ts
      Providers/                QueryClient, ThemeProvider, CssBaseline, StyledEngineProvider injectFirst, SocketProvider
      Router/                   routes; RoleGate/ nested inside
    pages/
      ClinicLoginPage/          `/` staff login: email + password, no clinic code, no admin link (ADR 0009)
      OwnerLoginPage/           `/portal/:clinicSlug` owner login with the clinic's name
      RegisterPage/             `/portal/:clinicSlug/register`
      AdminLoginPage/
      NotFoundPage/
    portals/
      owner/
        OwnerShell/             AppShell with owner navigation
        pages/
          PetListPage/          PetListPage.tsx, PetListPage.css, index.ts, PetCard/
          PetDetailPage/        RecordTimeline/, AddRecordDialog/
          BookAppointmentPage/  ClinicStaffPicker/, SlotPicker/
          AppointmentsPage/
          AssistantPage/        ChatPanel/, CitationList/
      vet/
        VetShell/
        pages/
          SchedulePage/         DayView/, AppointmentCard/
          PatientsPage/
          PatientDetailPage/
          AppointmentPage/      BriefPanel/, VisitNotesEditor/
      admin/
        AdminShell/
        pages/
          ClinicsPage/
          ClinicDetailPage/     StaffTable/, PatientsTable/
          KnowledgePage/
          AnalyticsPage/
      vet/pages/ClinicSettingsPage/  clinic name, address, hours, portal name (slug) and the owner-portal link (ADR 0009)
    components/                 shared components, same folder rules
      AppShell/                 sidebar (rail, phone drawer), NotificationBell, logout, footer (clinic address, today's hours)
      NotificationBell/         NotificationList/, NotificationItem/
      ErrorState/
      LoadingState/
      ConfirmDialog/
    api/
      client.generated.ts       from backend/openapi.json (openapi-typescript)
      client.ts                 openapi-fetch instance with auth middleware
      hooks/                    usePets.ts, useAppointments.ts, ... (TanStack Query wrappers)
    auth/
      store.ts                  access token in memory, refresh via cookie
      useAuth.ts
    lib/
      ids.ts                    short-uuid ⇄ UUID for route segments and petId params (ADR 0010)
      pets.ts                   describeAge(birthDate), sexLabel(sex): pure display helpers
      clinic.ts                 describeTodayHours(clinic): weekday in the clinic's time zone → "Open today 08:00–18:00"
    assets/favicon.svg          paw on the primary colour; linked from index.html so Vite ships it in dev and build
    components/PetAvatar/       photo or paw placeholder; fetches the bytes through the client (ADR 0011)
    components/PetPhotoPanel/   large avatar + file input: upload, replace, remove (ADR 0011)
    realtime/
      socket.ts                 socket.io-client singleton
      useNotifications.ts       list + unread count + socket listeners
      notificationLink.ts       notification kind + ids → portal route
  Dockerfile                    build stage → nginx:alpine
  nginx.conf                    serves SPA, proxies /api and /socket.io to the api container
  package.json, pnpm-lock.yaml, tsconfig.json, vite.config.ts, eslint.config.js
```

```
e2e/
  tests/
    auth/                       every seeded credential logs in and lands on its portal
    owner/                      add pet, book, cancel, records, assistant
    vet/                        schedule, patients, confirm, brief, visit notes, complete
    admin/                      clinics, staff, knowledge, analytics
    notifications/              two-context test: owner books → vet's bell updates live
    api/                        direct API tests via Playwright's request fixture
                                (status machine, authorization matrix, clinic isolation)
  fixtures/
    seed.ts                     typed accessors over the mounted seed manifest
    auth.ts                     login helpers, storage state per role
  playwright.config.ts
  Dockerfile                    from mcr.microsoft.com/playwright
  package.json, pnpm-lock.yaml
```

ADRs live in root `docs/adr/`: `0001-record-architecture-decisions`, `0002-single-repo-three-packages`, `0003-horizontal-layers`, `0004-manual-dependency-injection`, `0005-drizzle-over-orm`, `0006-ai-behind-provider-interface`, `0007-socket-io-for-realtime`, `0008-css-files-over-css-in-js`.

---
## 4. Layer Rules

Dependencies point downward only:

```
controllers ─┐
             ├→ services → domain/repositories
jobs ────────┘      ↓
                 common
```

| Layer | Owns | May import | Must not |
|---|---|---|---|
| `controllers/` | route registration, schema binding, auth preHandlers, mapping service results to HTTP | `services`, `schemas`, `common` | touch `domain/`, contain business rules, catch errors |
| `jobs/` | scheduled entry points | `services`, `common` | touch `domain/` directly, except `AllClinics` repository methods (section 12.6) |
| `services/` | business rules, orchestration, authorization decisions (not role gating), AI agent invocation, notification emission | `domain/repositories` (as interfaces), `common`, `services/notifications.service.ts` | import Fastify types, import any other service |
| `domain/` | Drizzle schema, repositories, migrations, seed | `common/config`, `common/errors`, `common/time` | import services or controllers |
| `schemas/` | TypeBox request/response types | `common` | import anything else |
| `common/` | cross-cutting: config, errors, logger, auth, clock, realtime, ai | nothing above it | import controllers/services/domain/jobs |

`.dependency-cruiser.cjs` encodes exactly these rules, including: `services/*` → `services/*` is forbidden except when the target is `services/notifications.service.ts`; `common/**` → anything outside `common/` is forbidden; `domain/**` → `common/{config,errors,time}.ts` only. `make depcruise` fails on any violation and is part of `make check`.

Cross-entity logic (appointments need pets, users, clinics) goes through the **service**, which receives every repository it needs in its constructor. `NotificationsService` is the single permitted service-to-service dependency: any service that emits notifications takes it as a constructor argument.

---

## 5. Dependency Injection

Manual, in `app.ts`. No container.

```ts
// app.ts (excerpt)
export function buildDeps(config: Config, overrides: Partial<Deps> = {}) {
  const db = createDb(config.databaseUrl)
  const clock = overrides.clock ?? systemClock
  const provider = overrides.provider ?? createProvider(config.ai)          // 'fake' | 'openai-compatible'
  const publisher = overrides.publisher ?? new NoopPublisher()              // replaced by Socket.IO in buildApp

  const repos = {
    users: new UsersRepository(db),
    owners: new OwnersRepository(db),
    clinics: new ClinicsRepository(db),
    pets: new PetsRepository(db),
    records: new RecordsRepository(db),
    appointments: new AppointmentsRepository(db),
    notifications: new NotificationsRepository(db),
    knowledge: new KnowledgeRepository(db),
  }

  const notifications = new NotificationsService(repos.notifications, publisher)
  const services = {
    auth: new AuthService(repos.users, config.jwt, clock),
    clinics: new ClinicsService(repos.clinics, repos.users, repos.appointments, notifications, clock),
    pets: new PetsService(repos.pets, repos.owners, repos.appointments),
    records: new RecordsService(repos.records, repos.pets, notifications, clock),
    appointments: new AppointmentsService(repos.appointments, repos.pets, repos.users, repos.clinics, notifications, clock),
    notifications,
    assistant: new AssistantService(repos.pets, repos.records, repos.knowledge, provider, clock),
    admin: new AdminService(repos.clinics, repos.appointments, repos.pets, provider),
  }
  return { db, clock, provider, publisher, repos, services }
}

export async function buildApp(opts: BuildOptions) {
  const app = Fastify({ logger }).withTypeProvider<TypeBoxTypeProvider>()
  await app.register(jwtPlugin, opts.config.jwt)
  await app.register(socketPlugin, { jwt: opts.config.jwt })               // decorates app.io
  await app.register(swaggerPlugins)
  app.setErrorHandler(errorHandler)

  const deps = buildDeps(opts.config, { ...opts.overrides, publisher: opts.overrides?.publisher ?? new SocketIoPublisher(app.io) })

  await app.register(authController(deps.services.auth), { prefix: '/api/v1/auth' })
  await app.register(notificationsController(deps.services.notifications), { prefix: '/api/v1/notifications' })
  // ... one register per controller

  if (opts.config.jobsEnabled) startScheduler(deps, opts.config)
  return app
}
```

Rules:
- Every service and repository is a class taking its dependencies as constructor arguments.
- Repositories implement an interface declared in the same file (`export interface PetsRepo { ... }` + `export class PetsRepository implements PetsRepo`). Services depend on the interface.
- `buildDeps` and `buildApp` are the only places where concrete classes are instantiated. The jobs CLI (`jobs/run.ts`) uses `buildDeps` without HTTP.
- Tests call `buildApp` with fakes injected through `opts.overrides` (`FakeClock`, `FakeProvider`, `FakePublisher`, in-memory repositories).

---

## 6. Data Model

All tables have `id uuid pk default gen_random_uuid()`, `created_at timestamptz`, `updated_at timestamptz`. Soft delete only where stated.

Entity relationships:

```
clinics 1 ──< users (role = vet)       staff, scoped to the clinic
clinics 1 ──< users (role = owner)     owners, scoped to the clinic; one person, two clinics → two accounts
owners  1 ──< pets                     pet's clinic = owner's clinic, fixed at creation
pets    1 ──< records
pets    1 ──< appointments >── 1 users (role = vet, same clinic)
users   1 ──< notifications            inbox, scoped to the clinic
```

Every row below the clinic carries `clinic_id` directly (copied from its parent at creation and never changed). This keeps clinic-isolation checks a single column comparison in every service and repository, which is the point of the whole model.

### clinics
`slug unique` (used in URLs and login), `name`, `address`, `timezone` (IANA), `opening_hours jsonb` (per weekday: open/close or null), `is_active`.

### users
`clinic_id fk clinics nullable`, `email`, `password_hash`, `role enum('owner','vet','admin')`, `display_name`, `specialties text[] nullable`, `is_active bool`.

Constraints:
- `(role in ('owner','vet')) = (clinic_id is not null)`: owners and vets always belong to exactly one clinic; admins never do.
- `unique (clinic_id, email)`: the same email can exist once per clinic.
- partial `unique (email) where clinic_id is null`: admin emails are globally unique.
- `specialties` is only meaningful for vets.

### owners
`user_id fk users unique`, `clinic_id fk clinics`, `phone`. Profile data for `owner` users. `clinic_id` copies the user's.

### pets
`owner_id fk owners`, `clinic_id fk clinics`, `name`, `species enum('dog','cat','rabbit','bird','reptile','other')`, `breed nullable`, `sex enum('male','female','unknown')`, `birth_date date nullable`, `neutered bool`, `microchip nullable`, `archived_at nullable` (soft delete).

`clinic_id` is set from the owner at creation and is immutable. Microchip is `unique (clinic_id, microchip)`, not globally unique, because the same animal legitimately exists as a separate patient at a second clinic.

### records
`pet_id fk pets`, `clinic_id fk clinics`, `author_user_id fk users`, `kind enum('weight','vaccination','medication','visit','note')`, `occurred_at timestamptz`, `data jsonb` (shape per kind, validated by TypeBox in the service), `summary text nullable` (owner-facing plain language, AI-generated for `visit`).

### appointments
`pet_id fk pets`, `clinic_id fk clinics`, `vet_user_id fk users`, `starts_at timestamptz`, `ends_at timestamptz`, `status enum('requested','confirmed','completed','cancelled','no_show')`, `reason text`, `urgency enum('routine','soon','urgent') nullable` (from triage), `triage_note text nullable`, `cancelled_by_user_id nullable`, `cancel_reason nullable`.

`clinic_id` copies the pet's; the service sets it and verifies `vet_user_id` belongs to the same clinic.

Constraints: `exclude using gist (vet_user_id with =, tstzrange(starts_at, ends_at) with &&) where (status in ('requested','confirmed'))` — no overlapping bookings per vet.

### notifications
`clinic_id fk clinics`, `recipient_user_id fk users`, `kind enum` (section 12.4), `title text`, `body text`, `data jsonb` (`{ petId?, appointmentId?, recordId? }`), `dedupe_key text nullable unique`, `read_at timestamptz nullable`.

Index: `(recipient_user_id, read_at, created_at desc)`.

### knowledge_articles
`clinic_id fk clinics nullable` (null = global), `title`, `body text`, `species text[] nullable`, `published bool`.

### knowledge_chunks
`article_id fk knowledge_articles`, `chunk_index int`, `content text`, `embedding vector(768)` (nomic-embed-text v1.5; ADR 0012).

Index: `hnsw (embedding vector_cosine_ops)`.

---

## 7. Business Rules (live in services)

### Clinics & staff
- Only admins create clinics and staff. Creating staff creates a `users` row with `role = 'vet'` and the clinic's id; the user receives an invite (seeded password in dev). Vet emails are unique across clinics. Vets edit their own clinic's settings, including its portal name (slug), which must stay unique (ADR 0009).
- Deactivating a clinic deactivates its staff and owners and cancels its open appointments. Deactivating a vet cancels that vet's open appointments (owners are notified, `appointment.cancelled`).
- Every owner and vet action is confined to their own clinic. Services compare `user.clinicId` (from the JWT) with the target resource's `clinic_id` and throw `ForbiddenError` on mismatch. The clinic is never taken from the request body or query string for owner/vet requests. Repositories for clinic-scoped tables take `clinicId` as a required first argument on every read and write, so an unscoped query does not compile. The only exception is methods suffixed `AllClinics`, used by jobs (section 12.6).

### Owners
- Register against a clinic (`clinicSlug` in the request). Email must be unused within that clinic; the same email at another clinic is a different account.
- An owner sees only their own pets, records, appointments, and notifications.

### Pets
- A pet belongs to exactly one owner; its clinic is the owner's clinic, copied at creation, never changed.
- Readable by: the owner; any vet of the same clinic; admins.
- Archiving a pet cancels its future appointments.
- Microchip is unique within a clinic.
- `birth_date` cannot be in the future.

### Records
- Owners can create `weight`, `medication`, `note`. Only vets can create `vaccination`, `visit`.
- `occurred_at` cannot be in the future.
- Weight records: `data = { kg: number }`, kg > 0.
- Vaccination records: `data = { vaccine: string, nextDueAt?: date }`.
- Visit records: `data = { diagnosis: string, medications: {name, dosage, durationDays}[], followUpAt?: date }`. `summary` is generated by `records.agent` on create and stored.
- A record created by a vet emits `record.created` to the owner.

### Appointments
- Always at the owner's clinic; the request carries `petId` and `vetUserId`, the service takes `clinicId` from the JWT and verifies the pet belongs to it.
- The vet must be active staff of that clinic, otherwise `ValidationError`.
- Must be inside clinic opening hours for the clinic's timezone.
- Must start in the future, at least 1 hour ahead.
- Duration is 15, 30, or 60 minutes.
- No overlap per vet (DB constraint enforces; service checks first for a clean error).
- Status transitions: `requested → confirmed | cancelled`, `confirmed → completed | cancelled | no_show`. Anything else is a `ConflictError`.
- Owners may cancel up to 2 hours before start. Vets/admins may cancel any time with a reason.
- When created with a free-text `reason`, `triage.agent` sets `urgency` and `triage_note`. Triage failure does not block booking; urgency stays null.
- Transitions emit notifications per section 12.4.

### Notifications
- Persisted first, pushed second. Push is best-effort: a failed push is logged and never fails the originating request.
- The recipient is always derived server-side from the entity (assigned vet, pet's owner), never from the request.
- Reminders carry a `dedupe_key`; inserting a duplicate is a silent no-op.
- A user can read and mark only their own notifications.

### Assistant (owner portal)
- Scope is always `{ ownerId, petId }`. Retrieval includes: the pet's records, knowledge articles for the pet's clinic plus global ones, filtered by the pet's species.
- Never retrieves another owner's data. This is enforced in `retrieval.ts` by requiring scope parameters, not by prompt.
- Response includes `citations: { recordId? articleId? }[]`.
- If the agent's output marks `suggestBooking: true`, the API returns `suggestedAppointment: { urgency, durationMinutes }`.
- Rate limit: 20 questions per owner per day (counted in memory first; move to DB table when needed).

### Vet brief
- `GET /appointments/:id/brief` (vet only): generated on demand, not stored. Contains the owner's reason, triage note, last 5 records, due vaccinations, last weight and trend.

### Admin analytics
- `POST /admin/ask` runs `analytics.agent` with read-only tools: `countAppointments(filters)`, `noShowRate(filters)`, `appointmentsByVet(clinicId, range)`, `patientsByClinic(range)`, `revenueProxy(range)` (count × duration). All tools take an optional `clinicId` filter. Tools query through repositories, never raw SQL from the model. Max 5 tool calls per question.

---
## 8. Auth & Authorization

- Accounts are `(clinic, email)` pairs for owners, and globally unique emails for vets and admins. The owner portal lives under `/portal/:clinicSlug/...`, the clinic (staff) portal under `/clinic/...`, the admin portal under `/admin` (ADR 0009).
- `POST /auth/register` `{ clinicSlug, email, password, displayName, phone }` creates an `owner` in that clinic only. Vets are created by admins through the clinic staff endpoint; admins are seeded or created by other admins.
- `POST /auth/login` `{ clinicSlug?, email, password }`. With `clinicSlug` (owner portal `/portal/:slug`), matches an owner of that clinic. Without it (clinic login at `/` and admin login at `/admin/login`), matches an admin, else a vet by email; vet emails are unique across clinics (ADR 0009). Returns `{ accessToken }` (JWT, 1h) and sets a refresh token cookie (7d, httpOnly).
- JWT payload: `{ sub: userId, role, clinicId? }`. `clinicId` is present for owners and vets, read from the database at token issuance.
- `requireRole('owner' | 'vet' | 'admin', ...)` is a Fastify preHandler used per route in controllers.
- Resource access (does this owner own this pet? does this pet belong to this vet's clinic?) is checked in the **service**, which throws `ForbiddenError`. Controllers only gate by role. The admin role is the only one that passes a clinic explicitly (as a path or query parameter).
- Socket.IO handshakes carry the same access token in `auth.token`; `common/auth.ts` exports `verifyToken()` used by both the HTTP plugin and the socket plugin (section 12.2).

---

## 9. Errors

`common/errors.ts`:

```ts
export class AppError extends Error { constructor(public code: string, message: string, public status: number, public details?: unknown) }
export class NotFoundError extends AppError      // 404
export class ValidationError extends AppError    // 400
export class UnauthorizedError extends AppError  // 401
export class ForbiddenError extends AppError     // 403
export class ConflictError extends AppError      // 409
export class RateLimitError extends AppError     // 429
export class UpstreamError extends AppError      // 502 (AI provider etc.)
```

Single `errorHandler` in `common/errors.ts` maps `AppError` → `{ error: { code, message, details? } }` with its status, Fastify validation errors → 400, everything else → 500 with the message hidden and the error logged. Services throw; controllers never catch.

---

## 10. API Surface (v1)

All routes under `/api/v1`. Response shapes defined in `schemas/`. Every route declares `response` schemas for 200/201 and relevant error codes so OpenAPI is complete.

```
POST   /auth/register                     public  { clinicSlug, ... } → owner in that clinic
POST   /auth/login                        public  { clinicSlug?, email, password }
POST   /auth/refresh                      cookie
POST   /auth/logout

GET    /me                                any role

GET    /clinics                           removed by ADR 0009: no public clinic directory
GET    /pets/:id/photo                     owner: image bytes, ETag/If-None-Match → 304 (ADR 0011)
PUT    /pets/:id/photo                     owner: multipart `file`, ≤5 MB, JPEG/PNG/WebP/AVIF by magic bytes
DELETE /pets/:id/photo                     owner: remove; Pet.photoUpdatedAt becomes null
GET    /patients/:id/photo                 vet (admin: ?clinicId): image bytes
PUT    /patients/:id/photo                 vet (admin: ?clinicId): replace
GET    /clinics/:slug                     public
POST   /clinics                           admin
PATCH  /clinics/:id                       admin, vet (own clinic; includes the portal name/slug)
POST   /clinics/:id/deactivate            admin
GET    /clinics/:slug/staff               public → active vets (id, displayName, specialties)
POST   /clinics/:id/staff                 admin  → creates vet user in this clinic
PATCH  /clinics/:id/staff/:userId         admin, vet (self)
POST   /clinics/:id/staff/:userId/deactivate   admin
GET    /clinics/:slug/availability?vetUserId&date   public → free slots

GET    /patients                          vet: own clinic; admin: ?clinicId required
GET    /patients/:id                      vet (same clinic), admin

GET    /pets                              owner: own
POST   /pets                              owner   (clinic comes from the token)
GET    /pets/:id                          owner (own)
PATCH  /pets/:id                          owner (own)
DELETE /pets/:id                          owner (own)   → archive

GET    /pets/:id/records                  owner (own), vet (same clinic), admin
POST   /pets/:id/records                  owner (own, limited kinds), vet (same clinic)
GET    /records/:id                       same as above
POST   /pets/:id/visit-notes/structure    vet (same clinic)  { rawNotes } → structured visit record draft (not persisted)
POST   /pets/:id/assistant                owner (own)  { question } → { answer, citations, suggestedAppointment? }

GET    /appointments                      owner: own pets; vet: own clinic (filter: mine); admin: ?clinicId required (filters: status, from, to)
POST   /appointments                      owner   { petId, vetUserId, startsAt, durationMinutes, reason }
GET    /appointments/:id
POST   /appointments/:id/confirm          vet (same clinic), admin
POST   /appointments/:id/cancel           owner (own, time rule), vet (same clinic), admin
POST   /appointments/:id/complete         vet (assigned)
POST   /appointments/:id/no-show          vet (same clinic), admin
GET    /appointments/:id/brief            vet (same clinic)

GET    /notifications?unreadOnly&limit&cursor   any role: own inbox, newest first
GET    /notifications/unread-count        any role: own
POST   /notifications/:id/read            any role: own
POST   /notifications/read-all            any role: own

GET    /admin/clinics                     admin  → every clinic, active or not
GET    /admin/knowledge                   admin
POST   /admin/knowledge                   admin   → also chunks + embeds
PATCH  /admin/knowledge/:id               admin   → re-embeds
POST   /admin/ask                         admin   { question } → { answer, toolCalls[] }

GET    /health                            public  { status, db: 'ok'|'fail' }
```

Socket.IO (not part of OpenAPI; documented in section 12.2):

```
WS     /socket.io                         handshake auth { token }
       server → client   notification:new          { notification }
       server → client   notification:unread-count { count }
       client → server   (none)
```

---

## 11. AI Layer (`common/ai/`)

### provider.ts

```ts
export interface ModelProvider {
  complete(req: { system: string; messages: Message[]; tools?: ToolSpec[]; json?: TSchema; maxTokens?: number }): Promise<Completion>
  embed(texts: string[]): Promise<number[][]>
}
export function createProvider(config: AiConfig): ModelProvider   // config.provider: 'fake' | 'openai-compatible'
```

`Completion` carries `text`, optional `toolCalls`, optional parsed `json`, and `usage`. Adapters:

- **openai-compatible.provider.ts**: works with OpenAI, local servers, most hosted vendors. Model names come from config. Sends `reasoning_effort`, constrains JSON with `json_schema`, retries a truncated answer once with double the budget, sends assistant `tool_calls` back, aborts after `AI_TIMEOUT_MS`, prefixes embeddings for nomic, and re-scores retrieval hits with a reranker (ADR 0012).
- **fake.provider.ts**: deterministic and offline. `embed` returns a vector derived from a hash of the text (stable across runs, so vector search returns stable neighbours). `complete` returns scripted output by agent: assistant → `{ answer: "Scripted answer for: <question>", citations: [first retrieved chunk], suggestBooking: question contains "book" }`; triage → `{ urgency: reason contains "blood" or "breath" ? 'urgent' : 'routine', note, durationMinutes: 30 }`; records structure → a fixed visit draft echoing the first line of the notes as diagnosis; analytics → one tool call then an answer quoting the tool result. Selected by `AI_PROVIDER=fake`; used in all tests and in dev when no key is configured.

### Agents

Each agent is a plain class with `run(input): Promise<output>`, taking `ModelProvider` and whatever it needs in its constructor. No framework.

- **assistant.agent**: builds scoped context via `retrieval.ts`, calls `complete` with a JSON schema `{ answer, citations, suggestBooking, urgency? }`.
- **triage.agent**: classification only. Input: reason, species, age. Output JSON `{ urgency, note, durationMinutes }`. Timeout 5s; on failure returns null.
- **records.agent**: two operations. `structure(rawNotes, pet)` → visit record draft JSON validated against the visit `data` schema. `summarize(record, pet)` → owner-facing paragraph.
- **analytics.agent**: tool loop. Max 5 iterations. Tools are typed functions in `tools/analytics.tools.ts` that call repositories.

### retrieval.ts

`retrieve({ ownerId, petId, question, limit })`:
1. embed question
2. query `knowledge_chunks` joined to articles where `clinic_id in (pet.clinicId, null)` and species matches, order by cosine distance, limit N
3. load the pet's last 20 records
4. return both as typed context blocks

Scope arguments are required at the type level. There is no unscoped retrieval function.

### Prompts
Markdown files in `prompts/`, loaded at startup, interpolated with a tiny `{{var}}` helper. No templating library.

### Chunking
Articles chunked at ~500 tokens with 50-token overlap on paragraph boundaries. Done in `embeddings.ts`.

---

## 12. Notifications & Real-time

### 12.1 Scope
An inbox per user with real-time delivery. Not a chat system; owner↔clinic message threads can be added later on the same transport and table design.

### 12.2 Transport
Socket.IO 4, attached to Fastify's HTTP server in `common/realtime/socket.plugin.ts`:

```ts
const io = new Server(app.server, { path: '/socket.io', serveClient: false })
io.use((socket, next) => {
  const user = verifyToken(socket.handshake.auth?.token)   // throws UnauthorizedError
  socket.data.user = user
  next()
})
io.on('connection', socket => socket.join(`user:${socket.data.user.sub}`))
app.decorate('io', io)
app.addHook('onClose', async () => { io.close() })
```

Rules:
- One namespace (`/`). One room per user: `user:{userId}`. Nothing else joins rooms.
- **Push-only.** The server emits; the client never emits. Every write (mark read, etc.) goes through REST. If the socket is down the inbox still works via REST, and on every `connect` the client refetches the list and unread count, which covers anything missed while disconnected.
- Events: `notification:new { notification }` and `notification:unread-count { count }`. Payload shapes are the same TypeBox schemas as the REST responses.
- Token expiry: the client's `auth` is a function returning the current access token; on `connect_error` with `unauthorized`, the client refreshes via REST and reconnects.
- Single API instance. Scaling out requires the Socket.IO Redis adapter; not in scope, noted in ADR 0007.

### 12.3 Publisher
```ts
// common/realtime/publisher.ts
export interface NotificationPublisher {
  publish(userId: string, event: 'notification:new' | 'notification:unread-count', payload: unknown): void
}
export class NoopPublisher implements NotificationPublisher {}            // jobs CLI, unit tests
// common/realtime/socket-io.publisher.ts
export class SocketIoPublisher implements NotificationPublisher {         // io.to(`user:${userId}`).emit(event, payload)
```

### 12.4 Kinds and triggers

| kind | recipient | trigger | title (example) | dedupe_key |
|---|---|---|---|---|
| `appointment.requested` | assigned vet | owner creates an appointment | "New booking: Max, Tue 10:00" | — |
| `appointment.confirmed` | pet's owner | vet/admin confirms | "Confirmed: Max, Tue 10:00 with Dr. Novak" | — |
| `appointment.cancelled` | the other party | owner cancels → vet; vet/admin cancels → owner | "Cancelled: Max, Tue 10:00" | — |
| `appointment.completed` | pet's owner | vet completes | "Visit summary for Max is ready" | — |
| `appointment.reminder` | pet's owner | job: confirmed appointment starts within 24h | "Reminder: Max tomorrow at 10:00" | `appointment.reminder:{appointmentId}` |
| `vaccination.due` | pet's owner | job: vaccination `nextDueAt` within 10 days | "Max: Rabies due on 18 Oct" | `vaccination.due:{recordId}` |
| `record.created` | pet's owner | a vet adds any record to the pet | "New record for Max: vaccination" | — |

`data` holds ids only (`petId`, `appointmentId`, `recordId`). The frontend maps kind + ids to a route (`realtime/notificationLink.ts`); the backend knows nothing about UI routes.

### 12.5 Service
```ts
class NotificationsService {
  async notify(input: { clinicId, recipientUserId, kind, title, body, data, dedupeKey? }): Promise<void>
  // insert (on dedupe conflict: return silently) → publish notification:new → publish notification:unread-count
  async list(userId, { unreadOnly, limit, cursor })
  async unreadCount(userId)
  async markRead(userId, id)       // ForbiddenError if not the recipient; then publish unread-count
  async markAllRead(userId)
}
```
`AppointmentsService`, `RecordsService`, and `ClinicsService` call `notify` after their own write succeeds. A failure inside `notify` is logged with the originating entity id and swallowed; it never fails the request.

### 12.6 Jobs
`jobs/scheduler.ts` registers `node-cron` schedules when `JOBS_ENABLED=true` (default `true` for `api`, `false` for test runners and the e2e api, which seed their reminder notifications directly).

| job | schedule | logic |
|---|---|---|
| `vaccination-reminders` | hourly | vaccination records with `nextDueAt` in `[now, now + VACCINATION_REMINDER_DAYS]`, pet not archived, owner active → `vaccination.due` with dedupe key |
| `appointment-reminders` | every 15 min | confirmed appointments with `starts_at` in `[now, now + APPOINTMENT_REMINDER_HOURS]` → `appointment.reminder` with dedupe key |

Each job is `run(deps): Promise<{ created: number }>`, unit-tested with fakes and a `FakeClock`, and runnable on demand: `make job-vaccination-reminders`, `make job-appointment-reminders` (`jobs/run.ts` builds deps via `buildDeps` with `NoopPublisher`; recipients see the result on next fetch).

Jobs are system-level and cross clinics. The repository methods they use are the only unscoped ones and are named with the suffix `AllClinics` (`findVaccinationsDueAllClinics(from, to)`, `findConfirmedStartingAllClinics(from, to)`). `scripts/audit.sh` fails if `AllClinics(` appears outside `jobs/` and `domain/repositories/`.

### 12.7 Frontend
- `realtime/socket.ts`: `io('/', { path: '/socket.io', autoConnect: false, auth: cb => cb({ token: getAccessToken() }) })`. Connected after login, disconnected on logout.
- `realtime/useNotifications.ts`: TanStack Query for `['notifications','list']` and `['notifications','unread-count']`; socket listeners update the query cache (`notification:new` prepends; `notification:unread-count` sets); `connect` invalidates both. Mutations `markRead`, `markAllRead` call REST.
- `components/NotificationBell/`: MUI `IconButton` + `Badge` (unread count, hidden at 0) opening a `Menu` with `NotificationList/` → `NotificationItem/`. Clicking an item marks it read and navigates to `notificationLink(notification)`. Rendered in `AppShell` for all roles.
- `data-testid`: `notification-bell`, `notification-badge`, `notification-menu`, `notification-item`, `notification-mark-all-read`.

### 12.8 Proxying
- `frontend/nginx.conf`: `location /socket.io/ { proxy_pass http://api:3000; proxy_http_version 1.1; proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade"; proxy_read_timeout 3600s; }`
- `frontend/vite.config.ts` (dev): `server.proxy['/socket.io'] = { target: 'http://api:3000', ws: true }`.

### 12.9 Tests
- Unit: `NotificationsService` with in-memory repo + `FakePublisher` (records calls): dedupe, recipient checks, unread count after mark read. Each emitting service: one test per kind asserting the recipient and kind.
- Integration (`test/integration/sockets.test.ts`): `app.listen({ port: 0 })`, connect `socket.io-client` with a vet token, create an appointment via `app.inject` as an owner, assert `notification:new` with kind `appointment.requested` arrives within 2s; assert a client with a bad token is refused.
- E2E (`tests/notifications/`): two browser contexts, vet logged in with the bell visible, owner books an appointment with that vet; assert the vet's `notification-badge` reads `1` without a reload, open the menu, click the item, assert navigation to the appointment.

---
## 13. Configuration

`common/config.ts` loads from environment, validates with TypeBox at startup, exits with a readable message on failure. It is the only file that reads `process.env` (`scripts/audit.sh` enforces this).

```
NODE_ENV, PORT, LOG_LEVEL
DATABASE_URL
JWT_SECRET, JWT_ACCESS_TTL, JWT_REFRESH_TTL, COOKIE_SECURE (defaults to true in production)
AI_PROVIDER (fake | openai-compatible), AI_BASE_URL, AI_API_KEY, AI_CHAT_MODEL, AI_REASONING_EFFORT, AI_TIMEOUT_MS,
AI_EMBED_BASE_URL, AI_EMBED_MODEL, AI_EMBED_QUERY_PREFIX, AI_EMBED_DOCUMENT_PREFIX, AI_RETRIEVAL_MAX_DISTANCE,
AI_RERANK_BASE_URL, AI_RERANK_MODEL, AI_RERANK_MIN_SCORE
ASSISTANT_DAILY_LIMIT
JOBS_ENABLED, VACCINATION_REMINDER_DAYS (10), APPOINTMENT_REMINDER_HOURS (24)
```

`backend/.env.example` lists all of them with dev defaults (`AI_PROVIDER=openai-compatible` against the local model containers of ADR 0012, `JOBS_ENABLED=true`). `make up` fails fast if `backend/.env` is missing.

---

## 14. Testing

### Unit (services, agents, jobs)
- File next to the subject: `services/appointments.service.test.ts`.
- Use `test/fakes/` in-memory repositories, `FakeClock`, `FakePublisher`, `FakeProvider` (scripted responses).
- Cover every business rule in section 7 and every notification kind in section 12.4 with at least one test. The test name states the rule.

### Integration (controllers, sockets)
- `test/integration/*.test.ts`. Build the real app with real Postgres (`pet_portal_test` database in the test compose override), real repositories, `FakeProvider`, `JOBS_ENABLED=false`.
- Each test file truncates tables in `beforeEach`. Use `test/helpers/seed.ts` (loads the subset of the seed manifest a test needs) and `test/helpers/auth.ts` for tokens per role and clinic.
- Use `app.inject()` for HTTP; the sockets test additionally listens on an ephemeral port (section 12.9).
- Every endpoint: one happy-path test, one test per declared error status, and one cross-clinic test (a vet or owner of clinic B gets 403/404 on a clinic A resource).
- Assert status, body shape, and side effects in the database.

### Not tested
Repositories have no dedicated tests; integration tests cover them.

### Frontend unit
Vitest + Testing Library in `frontend/`. Test components with real behaviour (forms, role gate, query hooks with MSW mocking the generated client's endpoints, the bell reacting to a mocked socket event). No snapshot tests.

### E2E
Playwright in `e2e/`, against the production images with `AI_PROVIDER=fake`. One spec file per user flow listed in the build order. Tests log in through the UI once per role and clinic and reuse storage state (`fixtures/auth.ts`). API-only checks (status transitions, authorization matrix, clinic isolation) live in `e2e/tests/api/` using Playwright's `request` fixture, which gives the automation engineer a direct line into backend behaviour without a browser. No `page.waitForTimeout`; use locator assertions with timeouts.

### Static checks
`make check` = typecheck (all three packages) + lint (all three) + depcruise + `scripts/check-components.mjs` + `scripts/audit.sh` + backend unit tests + frontend unit tests.

### Commands
All run inside containers (section 21): `make check`, `make test`, `make test-int`, `make test-web`, `make test-e2e`, `make test-all`. Package scripts (`pnpm test` etc.) are only ever invoked inside images.

---

## 15. Migrations

- Edit `domain/schema/*.ts` → `make generate` → review the SQL in `domain/migrations/` → commit both.
- `make migrate` applies (`domain/migrate.ts`, programmatic Drizzle migrator). Never on app boot.
- Never edit a committed migration. Add a new one.
- pgvector extension, the gist exclusion constraint, and the partial unique indexes are created in migration 0001 via custom SQL.
- Seeding is separate (section 16). `make reset` = drop volumes, start db, migrate, seed.

---

## 16. Seed Data & Test Credentials

### 16.1 Rules
- `make seed` is idempotent: it truncates every table except the migrations table and reloads everything. It refuses to run when `NODE_ENV=production`.
- Fixed UUIDs and credentials live in `backend/src/domain/seed/manifest.json`. The seed runner reads it; e2e mounts the same file read-only at `/app/seed-manifest.json` and reads it through `e2e/fixtures/seed.ts`. Nothing else may hard-code an id or an email.
- Dates are relative to seed time. "Next business day 10:00" means the next day the clinic is open, at 10:00 in the clinic's timezone. Offsets like `−14d` are plain offsets from now.
- Every step in the build order that adds a table, a kind, or a flow adds its seed data in the same commit.
- All seeded passwords are `Passw0rd!`.

### 16.2 Fixed id scheme
Valid v4-format UUIDs with a readable tail: `00000000-0000-4000-8000-TTTT0000NNNN`, where `TTTT` is the table code and `NNNN` the row number.

| table | TTTT | example |
|---|---|---|
| clinics | 0001 | `00000000-0000-4000-8000-000100000001` |
| users | 0002 | |
| owners | 0003 | |
| pets | 0004 | |
| records | 0005 | |
| appointments | 0006 | |
| knowledge_articles | 0007 | |
| notifications | 0008 | |

### 16.3 Test credentials

Dev stack (`make up`): frontend at `http://localhost:5173`, API at `http://localhost:3000`. Production-image stack: frontend at `http://localhost:8080` (API proxied under it). The agent's Playwright MCP and the humans' browsers use these URLs; they are the only things that reach the stack from outside Docker.

| # | Role | Clinic | Email | Password | Login URL (dev) | Lands on |
|---|---|---|---|---|---|---|
| 1 | admin | — | `admin@petportal.local` | `Passw0rd!` | `/admin/login` | `/admin/clinics` |
| 2 | vet | north-paws | `ana.novak@northpaws.local` | `Passw0rd!` | `/` | `/clinic/schedule` |
| 3 | vet | north-paws | `ben.carter@northpaws.local` | `Passw0rd!` | `/` | `/clinic/schedule` |
| 4 | vet | south-tails | `wei.chen@southtails.local` | `Passw0rd!` | `/` | `/clinic/schedule` |
| 5 | vet | south-tails | `lucia.romero@southtails.local` | `Passw0rd!` | `/` | `/clinic/schedule` |
| 6 | owner | north-paws | `mia.walker@petportal.local` | `Passw0rd!` | `/portal/north-paws` | `/portal/north-paws/pets` |
| 7 | owner | north-paws | `sam.rivers@petportal.local` | `Passw0rd!` | `/portal/north-paws` | `/portal/north-paws/pets` |
| 8 | owner | south-tails | `noah.reed@petportal.local` | `Passw0rd!` | `/portal/south-tails` | `/portal/south-tails/pets` |
| 9 | owner | south-tails | `sam.rivers@petportal.local` | `Passw0rd!` | `/portal/south-tails` | `/portal/south-tails/pets` |

Rows 7 and 9 are the same email at two clinics: two accounts, two different pets. Logging in at `/portal/north-paws` with Sam's credentials must never show Biscuit (south-tails), and vice versa.

Expected unread badge right after seeding: #2 → 1, #4 → 1, #6 → 1, #8 → 1, everyone else → 0 (badge hidden).

### 16.4 Seed contents

**Clinics**
- `north-paws` — North Paws Veterinary Clinic, 12 Birch Street, `Europe/Berlin`, Mon–Fri 08:00–18:00, Sat 09:00–13:00, Sun closed.
- `south-tails` — South Tails Animal Hospital, 8 Harbor Road, `America/New_York`, Mon–Fri 09:00–17:00, Sat–Sun closed.

**Users** (`0002…0001` through `0009`, in table order above): admin; Dr. Ana Novak (`general`, `surgery`); Dr. Ben Carter (`dentistry`); Dr. Wei Chen (`general`); Dr. Lucia Romero (`exotics`); Mia Walker; Sam Rivers (north-paws); Noah Reed; Sam Rivers (south-tails). One `owners` row per owner user with a phone number.

**Pets**
| id | name | species | breed | sex | born | neutered | microchip | owner | clinic |
|---|---|---|---|---|---|---|---|---|---|
| …0001 | Max | dog | Labrador Retriever | male | 2019-05-14 | yes | 985112000000001 | Mia | north-paws |
| …0002 | Luna | cat | European Shorthair | female | 2021-09-02 | yes | 985112000000002 | Sam (north) | north-paws |
| …0003 | Rocky | dog | Beagle | male | 2017-02-20 | no | 985112000000003 | Noah | south-tails |
| …0004 | Biscuit | rabbit | Holland Lop | female | 2023-03-30 | no | — | Sam (south) | south-tails |

**Records**
- Max: weights 30.2 kg (−90d), 31.0 (−60d), 31.8 (−30d), 32.5 (−7d), author Mia. Vaccination Rabies (occurred −360d, `nextDueAt` +5d, author Ana) → triggers the due reminder. Vaccination DHPP (−300d, due +65d). Visit (−14d, author Ana): diagnosis "Mild otitis externa", medications `[{ name: "Otic drops", dosage: "5 drops per ear, twice daily", durationDays: 7 }]`, `followUpAt` +14d, `summary` filled with a plain-language paragraph. Note by Mia (−16d): "Scratches ears after swimming".
- Luna: weight 4.1 kg (−30d). Vaccination FVRCP (−240d, due +120d). Vaccination Rabies (−355d, due +9d, author Ben) with **no** seeded `vaccination.due` row, so `make job-vaccination-reminders` creates exactly one notification on a fresh seed (section 22.10).
- Rocky: weight 12.4 kg (−20d). Vaccination Rabies (−358d, due +8d, author Wei) → reminder. Visit (−40d, author Wei) with summary.
- Biscuit: weight 1.6 kg (−10d). Note by Sam: "Started eating hay again".

**Appointments** (times are clinic-local, snapped to opening hours)
| id | pet | vet | status | when | duration | reason | urgency |
|---|---|---|---|---|---|---|---|
| …0001 | Max | Ana | requested | next business day 10:00 | 30 | Follow-up on ear infection | soon |
| …0002 | Luna | Ben | confirmed | +3 business days 11:30 | 30 | Annual check-up | routine |
| …0003 | Max | Ana | completed | −14d 10:00 | 30 | Ear scratching | — |
| …0004 | Luna | Ana | cancelled | −5d 09:00, cancelled by Sam, reason "Travelling" | 15 | Nail trim | — |
| …0005 | Max | Ben | no_show | −21d 14:00 | 30 | Dental check | — |
| …0006 | Rocky | Wei | requested | next business day 09:30 | 15 | Rabies booster | routine |
| …0007 | Biscuit | Lucia | confirmed | +2 business days 14:00 | 60 | Dental check | routine |
| …0008 | Rocky | Wei | completed | −40d 11:00 | 30 | Limping | — |

**Knowledge articles** (published; 3–5 paragraphs of general care information each, written by the agent, no dosages or drug names)
- …0001 north-paws, "Caring for your dog's ears", species `[dog]`
- …0002 south-tails, "Rabbit dental health basics", species `[rabbit]`
- …0003 global, "Core vaccination schedules for dogs and cats", species `[dog, cat]`
Chunks and embeddings are produced by the configured provider at seed time (`fake` in dev and tests).

**Notifications**
| id | recipient | kind | about | read |
|---|---|---|---|---|
| …0001 | Ana | appointment.requested | appointment …0001 | no |
| …0002 | Wei | appointment.requested | appointment …0006 | no |
| …0003 | Mia | vaccination.due (dedupe key set) | Max Rabies, record id | no |
| …0004 | Noah | vaccination.due (dedupe key set) | Rocky Rabies, record id | no |
| …0005 | Sam (north) | appointment.confirmed | appointment …0002 | yes |
| …0006 | Mia | appointment.completed | appointment …0003 | yes |
| …0007 | Sam (north) | appointment.reminder (dedupe key set) | appointment …0002 | yes |

### 16.5 Smoke procedure (the agent, with Playwright MCP)

Run after every build step that touches the frontend, before marking the step done:

1. `make up` is running and `make seed` has been run (or `make reset`).
2. Open `http://localhost:5173/`. Assert the clinic login page (`data-testid="clinic-login-page"`) shows no clinic names and no admin link; open `/portal/north-paws` and assert the owner login shows the clinic name (ADR 0009).
3. For every row of 16.3 that the step affects (all nine rows at steps 4 and 24): open the login URL, fill `email-input` and `password-input`, click `login-button`, assert the URL equals "Lands on", assert `data-testid="{role}-shell"` is visible, assert `notification-badge` text equals the expected unread count or is absent when 0.
4. Exercise the screen the step added using its `data-testid`s; confirm the API calls succeed (no `ErrorState` visible).
5. Click `logout-button`; assert redirect to the clinic's login page (or `/admin/login`).
6. Screenshots are for the agent's own verification and are not committed.

---
## 17. Backend Conventions

- Files: `kebab-case.ts`. Classes: `PascalCase`. One class per file. Suffix by layer: `.controller.ts`, `.service.ts`, `.repository.ts`, `.schema.ts`, `.agent.ts`, `.job.ts`.
- Controllers export a function `(service) => FastifyPluginAsync`.
- Services return domain objects or throw `AppError`. Never return `{ ok, error }` unions.
- Repositories return rows typed by Drizzle `$inferSelect`; take `$inferInsert` for writes. No business logic. Clinic-scoped methods take `clinicId` first.
- IDs are UUID strings everywhere. Dates are `Date` in code, ISO strings on the wire.
- No `any`. No `as` casts outside `test/` (`as const` is fine). No default exports. No `console.log` (use the logger). No `process.env` outside `common/config.ts`. No comments at all (ADR 0013; ESLint `local/no-comments`, Stylelint, `scripts/audit.sh`): open items go in `docs/PROGRESS.md` under Known gaps.
- Every public function in `services/` has a one-line JSDoc stating the rule it enforces or the side effect it has.
- Commits: Conventional Commits. PRs under ~400 lines.

---

## 18. Frontend Rules

These are enforced by ESLint and `scripts/check-components.mjs`, both part of `make check`. A violation fails the build.

### 18.1 Component folders
1. Every React component lives in its own folder named after it, containing exactly:
   - `Name.tsx` — the component, a named export, one component per file
   - `Name.css` — its styles, always present even if nearly empty
   - `index.ts` — `export { Name } from './Name'` and nothing else
   - optionally `Name.test.tsx`
2. A sub-component used only by this component is a folder nested inside it, with the same structure. Shared components go in `src/components/`.
3. `.tsx` is reserved for components. Hooks, stores, API modules, utilities are `.ts`. The only `.tsx` outside a component folder is `src/main.tsx`.
4. Imports go through the folder: `import { PetCard } from './PetCard'`, never `./PetCard/PetCard`.
5. Pages are components too: `pages/PetListPage/PetListPage.tsx`. Shells (`OwnerShell`, `VetShell`, `AdminShell`) are components.
6. `scripts/check-components.mjs` walks `frontend/src` and fails if: a `.tsx` file is not named after its folder; a component folder lacks `Name.css` or `index.ts`; `index.ts` exports anything other than the component; a folder holds more than one non-test `.tsx`; a `.css` file has no sibling component (exception: `app/global.css`).

### 18.2 MUI
7. Every UI element is an MUI v7 component, imported by path: `import Button from '@mui/material/Button'`. Barrel imports (`from '@mui/material'`) are rejected by ESLint. Raw HTML is allowed only for structural wrappers (`div`, `section`, `form`, `nav`) and text inside `Typography`.
8. MUI props that select variants are fine (`variant`, `color`, `size`, `spacing`, `direction`, `fullWidth`...). The forbidden ones are the style escape hatches listed in 18.3.
9. The theme is created once in `app/theme.ts`: `createTheme({ cssVariables: true, palette, typography, shape, components })`. It is the only place type sizes live: 16px base, `body1` 1rem/1.5, headings 1.125–2.75rem at line-height 1.15–1.3, sentence-case buttons, `text.secondary` at 7:1 contrast; component overrides lift tables, inputs, chips and alerts onto the same scale (ADR 0010). `Providers` wraps the app in `<StyledEngineProvider injectFirst><ThemeProvider theme={theme}><CssBaseline />…`. `injectFirst` makes MUI inject its styles before ours, so the component CSS files override MUI defaults at equal specificity without `!important`.

### 18.3 Styling
10. **No `sx`. No `style`. No `styled()`. No emotion `css`. No CSS-in-JS. No inline `<style>`.** ESLint rejects all of them (config in 18.6).
11. All styling lives in the component's CSS file, imported at the top of the component file: `import './Name.css'`. Plain CSS, global scope, no CSS modules, no preprocessor.
12. Markup uses plain string class names: `className="header"`. The component's root element carries the component name in kebab-case; inner elements carry short descriptive names.
13. Every rule in the CSS file is nested under the root class using native CSS nesting, so `.header` in one component never collides with `.header` in another.
14. Conditional classes are composed with `clsx`: `className={clsx('row', isUrgent && 'urgent')}`.
15. Palette and shape come from MUI's CSS variables: `var(--mui-palette-primary-main)`, `var(--mui-palette-text-secondary)`, `var(--mui-shape-borderRadius)`. Spacing is written in px as multiples of 8. No hex colours in component CSS.
16. Responsive rules are media queries in the same CSS file. Every page must work at 390px: below 720px the `AppShell` sidebar becomes a drawer opened from a top bar and every form opens as a full-screen `FormSheet` page, every `Table` sits in a `TableContainer` with the global `table-scroll` class, and running text is capped at 72ch (`p`, `.measure` in `global.css`) (ADRs 0010, 0014).

```tsx
// components/AppointmentCard/AppointmentCard.tsx
import './AppointmentCard.css'
import Card from '@mui/material/Card'
import Typography from '@mui/material/Typography'
import clsx from 'clsx'
import { StatusChip } from './StatusChip'

type Props = { appointment: Appointment }

export function AppointmentCard({ appointment }: Props) {
  return (
    <Card className={clsx('appointment-card', appointment.urgency === 'urgent' && 'urgent')} data-testid="appointment-item">
      <div className="header">
        <Typography className="title" variant="subtitle1">{appointment.petName}</Typography>
        <StatusChip status={appointment.status} />
      </div>
      <Typography className="time" variant="body2">{formatTime(appointment.startsAt)}</Typography>
    </Card>
  )
}
```

```css
/* components/AppointmentCard/AppointmentCard.css */
.appointment-card {
  padding: 16px;
  border-left: 4px solid transparent;

  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .title {
    font-weight: 600;
  }

  .time {
    color: var(--mui-palette-text-secondary);
  }

  &.urgent {
    border-left-color: var(--mui-palette-error-main);
  }

  @media (max-width: 600px) {
    padding: 8px;
  }
}
```

```ts
// components/AppointmentCard/index.ts
export { AppointmentCard } from './AppointmentCard'
```

### 18.4 Data and state
17. Components never call `fetch` or the generated client directly. They use hooks in `api/hooks/`, which wrap `openapi-fetch` with TanStack Query. `scripts/audit.sh` fails on `fetch(` outside `src/api/`.
18. Server state lives in TanStack Query. Auth lives in `auth/store.ts`. Everything else is local component state. No global state library.
19. Forms: react-hook-form with MUI `TextField` through `Controller`. Client-side validation is minimal (required, format). The API is the authority: `ValidationError.details` from the response is shown field by field.
20. Every page renders `LoadingState` while pending and `ErrorState` on error. No silent failures.

### 18.5 Testability
21. `data-testid` is required on: every page root (`{page}-page`), every shell root (`owner-shell`, `vet-shell`, `admin-shell`), every interactive element (`{action}-button`, `{field}-input`, `{name}-select`), every list item (`{entity}-item`), the landing page clinic links (`clinic-link-{slug}`), and the notification elements listed in 12.7. Kebab-case, stable, never derived from display text. Used by e2e and by the agent's smoke procedure (16.5).
22. A component with logic (conditionals, handlers, derived values) has a unit test. Pure layout components do not.

### 18.6 Routing
23. Routes (ADR 0009): `/` (clinic login for staff), `/clinic/*` (staff portal), `/portal/:clinicSlug` (owner login), `/portal/:clinicSlug/register`, `/portal/:clinicSlug/*` (owner portal), `/admin/login`, `/admin/*`. Entity ids in route segments and `petId` query params are `short-uuid` flickrBase58 ids (`lib/ids.ts`: `toShortId` when building a link, `toUuid` when reading a param; a raw UUID is accepted too). The API only ever receives UUIDs (ADR 0010).
24. `RoleGate` reads role and `clinicId` from the token. Wrong role for the portal → redirect to that user's home. Owner portal slug in the URL not matching the token's clinic → logout and redirect to that clinic's owner login.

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
## 19. Build Order

Build in this order; each step ends with the completion gate in section 22.8 and a commit. Backend and frontend steps are interleaved so the frontend never waits more than one step behind the API and e2e tests exist from the first screen. `docs/PROGRESS.md` mirrors this list.

1. **Repo scaffold.** Root compose files, `Makefile`, `scripts/audit.sh`, `scripts/check-components.mjs`, `docs/PROGRESS.md`, ADRs 0001–0002. `backend/`: Dockerfile, tooling, tsconfig, ESLint, Prettier, Vitest, dependency-cruiser rules, `config.ts`, `logger.ts`, `errors.ts`, `time.ts`, `app.ts` with `/health`, integration test for `/health`. `frontend/`: Dockerfile, Vite, MUI theme with `cssVariables`, `Providers` (incl. `StyledEngineProvider injectFirst`), `Router`, `App`, `LandingPage` showing API health, ESLint rules from 18.7, nginx.conf. `e2e/`: Dockerfile, Playwright config, one test asserting the landing page. Done when `make up` serves both, `make check` and `make test-e2e` pass, and no Node is installed on the host.
2. **Database + seed foundation.** Drizzle setup, full schema from section 6 (all tables, including notifications and knowledge), migration 0001 (pgvector, exclusion constraint, partial unique indexes), `migrate.ts`, seed runner + `manifest.json` + data for clinics, users, owners, pets. `make reset` works. `e2e/fixtures/seed.ts` reads the mounted manifest.
3. **Clinics (read side) + Auth (API).** Public clinic endpoints, users repository, auth service and controller, JWT plugin, `requireRole`, `verifyToken`. Tests: register at a clinic; same email at a second clinic succeeds; same email at the same clinic fails; login with and without `clinicSlug`; refresh; role gating. `make openapi`, `make client`.
4. **Auth (web + e2e).** `LandingPage` lists clinics, `LoginPage`, `RegisterPage`, `AdminLoginPage`, auth store, `RoleGate`, the three shells with `AppShell` (bell slot empty). E2E `tests/auth/`: all nine credentials from 16.3 log in and land on the right portal; Sam at north-paws never sees south-tails data. Smoke procedure 16.5 passes for all nine.
5. **Clinics & staff (API, write side).** Clinic create/update/deactivate, staff create/update/deactivate, availability endpoint (opening hours minus booked slots), clinic-scoped repository base used by every later table.
6. **Owners & pets (API).** Pets CRUD with clinic copied from the owner, ownership and clinic-scope checks, archive cascade, `/patients` for vets and admins.
7. **Owner portal: pets (web + e2e).** `PetListPage`, `PetDetailPage` (without records yet), add, edit, archive.
8. **Records (API).** CRUD with per-kind `data` validation and role rules. `summary` null for now. Seed records.
9. **Appointments (API).** All rules from section 7, status machine, cancellation policy, availability integration. No triage yet. Seed appointments.
10. **Notifications core (API).** Repository, `NotificationsService`, `NoopPublisher`, `SocketIoPublisher`, `socket.plugin.ts`, REST endpoints, emission from appointments (`requested`, `confirmed`, `cancelled`, `completed`), records (`record.created`), and clinics (`cancelled` on staff deactivation). Seed notifications. Unit tests per kind; `sockets.test.ts`.
11. **Notification bell (web + e2e).** `realtime/socket.ts`, `useNotifications`, `notificationLink`, `NotificationBell` in `AppShell`, vite and nginx proxying for `/socket.io`. Unit test with a mocked socket. E2E `tests/notifications/` two-context test. Smoke: badge counts from 16.3.
12. **Owner portal: records + booking (web + e2e).** Record timeline, add weight/medication/note, `BookAppointmentPage` (staff → date → slot), `AppointmentsPage`, cancel.
13. **Vet portal: schedule + patients + visits (web + e2e).** `SchedulePage` (day/week, mine/clinic), `PatientsPage`, `PatientDetailPage`, confirm, complete, no-show, add vaccination/visit records. E2E negative test: a vet from clinic B cannot open a clinic A patient.
14. **Admin portal: clinics, staff, patients (web + e2e).** `ClinicsPage`, `ClinicDetailPage` with `StaffTable` and `PatientsTable`, deactivate flows.
15. **Jobs.** `scheduler.ts`, `run.ts`, `vaccination-reminders.job.ts`, `appointment-reminders.job.ts`, `AllClinics` repository methods, `make job-*` targets. Unit tests with `FakeClock` (inside window, outside window, dedupe on second run). Integration test: run the job twice, assert one notification.
16. **AI foundation (API + admin web).** `ModelProvider`, `createProvider`, `fake.provider.ts`, `openai-compatible.provider.ts`, embeddings, chunking, knowledge admin endpoints, `retrieval.ts`. Seed articles with embeddings. `KnowledgePage` in the admin portal.
17. **Assistant (API + web + e2e).** Agent, endpoint, rate limit, citations; `AssistantPage` with `ChatPanel`, `CitationList`, and the "book this" action. E2E uses the fake provider's scripted answer.
18. **Triage (API + web).** Hook into appointment creation, non-blocking. Urgency badge on the vet schedule.
19. **Records agent (API + web).** Structure endpoint + summary on visit create; `VisitNotesEditor` "draft from notes" button; owner sees plain-language summaries.
20. **Vet brief (API + web).** Endpoint + `BriefPanel`.
21. **Admin analytics (API + web + e2e).** Tools, agent, endpoint, `AnalyticsPage`.
22. **OpenAPI and client review.** Every route has complete response schemas; `make openapi-check` and `make client-check` clean; generated client has no `unknown` types.
23. **ADRs 0003–0008**, written as each decision lands, not at the end; this step only verifies they exist and match the code.
24. **Final acceptance** (section 22.10).

---

## 20. Definition of Done (per step)

- `make check` passes (typecheck, lint, depcruise, component structure, audit, backend unit tests, frontend unit tests), inside containers.
- `make test-int` passes. `make test-e2e` passes for steps that touch the frontend.
- `make openapi-check` and `make client-check` pass: `openapi.json` and `client.generated.ts` are regenerated and committed whenever the API changed.
- Unit tests for every rule introduced; integration tests per endpoint introduced (happy, each error status, cross-clinic); e2e test per user flow introduced.
- Seed data updated for every table, kind, or flow introduced.
- Smoke procedure 16.5 executed for every role the step affects.
- `docs/PROGRESS.md` ticked, Known gaps updated.
- README updated if a command or env var was added.

---
## 21. Containerization

**Rule: nothing in this project is run on the host except `docker`, `docker compose`, `make`, and `git`.** No local Node, pnpm, Playwright, or Postgres. If a command cannot be run through `make`, it is not a supported command. There is no CI; every check runs locally through the same `make` targets.

### Backend Dockerfile (multi-stage)

```
base     node:24-alpine, corepack enable, pnpm pinned via packageManager field, non-root user `app`
deps     copy package.json + pnpm-lock.yaml, pnpm install --frozen-lockfile
dev      from deps; copy nothing (source is bind-mounted); CMD pnpm dev   (tsx watch --inspect=0.0.0.0:9229 src/server.ts)
build    from deps; copy src, tsconfig; pnpm build; pnpm prune --prod
runtime  node:24-alpine, non-root, copy dist + prod node_modules + domain/migrations + domain/seed/manifest.json + ai/prompts;
         CMD node dist/server.js; HEALTHCHECK wget -qO- http://localhost:3000/health
```

The `runtime` stage is the image used by the e2e stack and by `make prod-build`. The `dev` stage is used by the dev override. One Dockerfile, selected with `target:`.

`.dockerignore`: `node_modules`, `dist`, `.git`, `coverage`, `*.md` except prompts.

### Frontend Dockerfile

```
deps     node:24-alpine, pnpm install --frozen-lockfile
dev      from deps; CMD pnpm dev --host 0.0.0.0   (vite, bind-mounted source)
build    from deps; copy src; pnpm build
runtime  nginx:alpine; copy dist → /usr/share/nginx/html; copy nginx.conf
```

`nginx.conf` serves the SPA with history fallback, proxies `/api/` to `http://api:3000/`, and proxies `/socket.io/` with WebSocket upgrade headers (section 12.8). The browser only ever talks to one origin, so CORS is never configured.

### E2E Dockerfile

`FROM mcr.microsoft.com/playwright:v<pinned>-noble`, `pnpm install --frozen-lockfile`, `CMD pnpm playwright test`. Reports written to a bind-mounted `e2e/report/`.

### docker-compose.yml (root, base)

```yaml
services:
  db:
    image: pgvector/pgvector:pg16
    environment: POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB=pet_portal
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck: pg_isready, interval 5s
    ports: ["5432:5432"]   # exposed for GUI clients only

  migrate:
    build: { context: ./backend, target: runtime }
    command: node dist/domain/migrate.js
    env_file: backend/.env
    depends_on: { db: { condition: service_healthy } }
    profiles: [tools]

  seed:
    build: { context: ./backend, target: runtime }
    command: node dist/domain/seed/index.js
    env_file: backend/.env
    depends_on: { db: { condition: service_healthy } }
    profiles: [tools]

  tools:                                     # runs repo-level scripts; no project deps needed
    image: node:24-alpine
    volumes: [.:/repo]
    working_dir: /repo
    profiles: [tools]

  api:
    build: { context: ./backend, target: runtime }
    env_file: backend/.env
    expose: ["3000"]
    depends_on: { db: { condition: service_healthy } }
    healthcheck: wget -qO- http://localhost:3000/health

  web:
    build: { context: ./frontend, target: runtime }
    ports: ["8080:80"]
    depends_on: { api: { condition: service_healthy } }

volumes:
  pgdata:
```

`migrate`, `seed`, and `tools` are behind the `tools` profile so `docker compose up` does not run them implicitly. `api` is not published to the host in the base file; the browser reaches it through `web`'s nginx proxy at `http://localhost:8080/api`.

### docker-compose.dev.yml (override)

```yaml
services:
  api:
    build: { target: dev }
    volumes:
      - ./backend/src:/app/src
      - ./backend/test:/app/test
      - ./backend/tsconfig.json:/app/tsconfig.json
      - ./backend/openapi.json:/app/openapi.json
      - api_node_modules:/app/node_modules   # named volume: container-owned, never host-owned
    environment: { NODE_ENV: development, LOG_LEVEL: debug }
    ports: ["3000:3000", "9229:9229"]        # direct API access + inspector in dev only

  migrate:
    build: { target: dev }
    command: pnpm db:migrate                 # tsx src/domain/migrate.ts
    volumes: [same as api]

  seed:
    build: { target: dev }
    command: pnpm db:seed                    # tsx src/domain/seed/index.ts
    volumes: [same as api]

  web:
    build: { target: dev }
    volumes:
      - ./frontend/src:/app/src
      - ./frontend/index.html:/app/index.html
      - ./frontend/vite.config.ts:/app/vite.config.ts
      - web_node_modules:/app/node_modules
    ports: ["5173:5173"]                     # vite dev server; proxies /api and /socket.io (ws) to api:3000
    environment: { VITE_API_PROXY: "http://api:3000" }

volumes:
  api_node_modules:
  web_node_modules:
```

`node_modules` is never bind-mounted from the host; each lives in a named volume so host OS and container OS never share binaries.

### docker-compose.test.yml (override)

```yaml
services:
  db-test:
    image: pgvector/pgvector:pg16
    environment: POSTGRES_DB=pet_portal_test ...
    tmpfs: [/var/lib/postgresql/data]       # fast, disposable
    healthcheck: pg_isready

  backend-test:
    build: { context: ./backend, target: dev }
    volumes: [same as dev api]
    environment: { NODE_ENV: test, DATABASE_URL: postgres://.../pet_portal_test, AI_PROVIDER: fake, JOBS_ENABLED: "false" }
    depends_on: { db-test: { condition: service_healthy } }
    profiles: [test]

  api-e2e:                                   # the real runtime image, against db-test, migrated + seeded on start
    build: { context: ./backend, target: runtime }
    command: sh -c "node dist/domain/migrate.js && node dist/domain/seed/index.js && node dist/server.js"
    environment: { NODE_ENV: test, DATABASE_URL: postgres://.../pet_portal_test, AI_PROVIDER: fake, JOBS_ENABLED: "false" }
    depends_on: { db-test: { condition: service_healthy } }
    profiles: [e2e]

  web-e2e:
    build: { context: ./frontend, target: runtime }
    depends_on: { api-e2e: { condition: service_healthy } }
    profiles: [e2e]

  e2e:
    build: { context: ./e2e }
    volumes:
      - ./e2e/tests:/app/tests
      - ./e2e/report:/app/report
      - ./backend/src/domain/seed/manifest.json:/app/seed-manifest.json:ro
    environment: { BASE_URL: "http://web-e2e", API_URL: "http://api-e2e:3000", SEED_MANIFEST: /app/seed-manifest.json }
    depends_on: { web-e2e: { condition: service_healthy } }
    profiles: [e2e]
```

E2E runs against the production images with the `fake` AI provider so runs are deterministic and cost nothing.

### Makefile (root)

```
up           compose -f base -f dev up --build                       # db + api (watch) + web (vite)
down         compose down
reset        compose down -v && compose up -d db && make migrate && make seed
logs         compose logs -f api web
shell-api    compose exec api sh
shell-web    compose exec web sh

migrate      compose --profile tools run --rm migrate
generate     compose run --rm api pnpm db:generate                    # writes SQL into bind-mounted backend/src/domain/migrations
seed         compose --profile tools run --rm seed
openapi      compose run --rm api pnpm openapi:export                 # writes backend/openapi.json
client       compose run --rm web pnpm generate:client                # reads ../backend/openapi.json → src/api/client.generated.ts
openapi-check   make openapi && git diff --exit-code backend/openapi.json
client-check    make client  && git diff --exit-code frontend/src/api/client.generated.ts

job-vaccination-reminders    compose exec api pnpm job vaccination-reminders
job-appointment-reminders    compose exec api pnpm job appointment-reminders

test         compose -f base -f test run --rm backend-test pnpm test
test-int     compose -f base -f test run --rm backend-test pnpm test:int
test-web     compose run --rm web pnpm test                           # vitest + testing-library
test-e2e     compose -f base -f test --profile e2e up --build --abort-on-container-exit --exit-code-from e2e
test-all     test + test-int + test-web + test-e2e

typecheck    api pnpm typecheck && web pnpm typecheck && e2e pnpm typecheck
lint         api pnpm lint && web pnpm lint && e2e pnpm lint
depcruise    compose run --rm api pnpm depcruise
components   compose --profile tools run --rm tools node scripts/check-components.mjs
audit        compose --profile tools run --rm tools sh scripts/audit.sh
check        typecheck + lint + depcruise + components + audit + test + test-web

prod-build   docker build --target runtime ./backend -t pet-portal-api:local && docker build --target runtime ./frontend -t pet-portal-web:local
```

`compose` above means `docker compose` with the appropriate `-f` files; the Makefile defines `COMPOSE_BASE`, `COMPOSE_DEV`, `COMPOSE_TEST` variables once. `git diff --exit-code` is the one host-side command besides docker and make, and git is allowed on the host.

### Client generation contract

`backend/openapi.json` is committed. `make openapi-check` regenerates it and fails if it differs from the committed file, so the committed spec always matches the code. `make client-check` does the same for `frontend/src/api/client.generated.ts`. Both are part of the completion gate (22.8); a backend change that alters the API is not done until both files are regenerated and committed in the same commit.

### Debugging inside the container

API: `tsx watch --inspect=0.0.0.0:9229` in the dev target; attach from VS Code with `localRoot: ${workspaceFolder}/backend/src`, `remoteRoot: /app/src`. Frontend: browser devtools against vite on `:5173` as usual. Playwright: `make test-e2e` with `--trace on` and open the trace from `e2e/report/` on the host. Documented in the README.

---
## 22. Implementation Checklist (mandatory for the implementing agent)

This section exists so nothing is missed. Every item is a yes/no question with a command or a file to look at. If an item cannot be answered yes, the step is not done. Do not reorder, skip, or batch steps.

### 22.1 Progress tracking
`docs/PROGRESS.md` has this exact shape and is the first file created in step 1:

```markdown
# Progress

## Build order (section 19)
- [ ] 01 Repo scaffold
- [ ] 02 Database + seed foundation
...
- [ ] 24 Final acceptance

## Known gaps
- (none)
```

- Tick an item only after 22.8 passed in full for that step.
- Anything deferred, simplified, or not working goes under Known gaps as `- [step NN] <file>: <what is missing>`. A `TODO` in code is not allowed; this list is the only place for open items.
- At the start of every session: read this file, find the first unticked step, continue there. Never start a later step while an earlier one is unticked.

### 22.2 Session start
- [ ] Read sections 22, 3, 4, 17, 18 of this document in full.
- [ ] Read `docs/PROGRESS.md`; identify the current step; read the sections that step references.
- [ ] `make up` is running; `http://localhost:3000/health` returns `{ status: 'ok', db: 'ok' }` (step 2 onwards: run `make reset` first if the schema changed).
- [ ] `git status` is clean, or the dirty files belong to the current step.
- [ ] Working on a branch named `step-NN-<short-name>`.

### 22.3 Per new table
- [ ] `domain/schema/<table>.ts` exists, exported from `schema/index.ts`, with `id`, `created_at`, `updated_at`, and `clinic_id` (unless the table is `clinics` or an admin-only table).
- [ ] `make generate` produced a migration; the SQL was read line by line; custom SQL (extensions, exclusion constraints, partial indexes) added where Drizzle cannot express it.
- [ ] `make reset` runs clean from an empty volume.
- [ ] Repository created with an interface in the same file; every clinic-scoped method takes `clinicId` first; cross-clinic methods are suffixed `AllClinics` and exist only for jobs.
- [ ] In-memory fake added to `test/fakes/` with the same interface.
- [ ] Seed data added to `domain/seed/data/` with fixed ids from the manifest scheme (16.2) and listed in 16.4.
- [ ] Fixed ids and any credentials added to `manifest.json`.

### 22.4 Per new endpoint
- [ ] Request and response schemas in `schemas/<name>.schema.ts`; response schemas declared for the success status and every error status the service can throw.
- [ ] Route in the controller with `requireRole(...)`; the controller only validates, calls one service method, and maps the result. No try/catch. No business rule.
- [ ] Service method with a one-line JSDoc naming the rule or side effect; clinic scope taken from the token's user, never from the request, for owner/vet roles.
- [ ] Unit test per business rule the method enforces, named after the rule.
- [ ] Integration test file for the controller has: happy path; one test per error status; one cross-clinic test (clinic B actor → 403 or 404 on a clinic A resource); side effects asserted in the database.
- [ ] `make openapi && make client` run; both generated files committed with the change.
- [ ] Endpoint appears in section 10 of this document (add it if the step introduces one that is missing).

### 22.5 Per new business rule
- [ ] Rule is written in section 7 (add it if missing).
- [ ] Enforced in exactly one service method; not duplicated in the controller or repository.
- [ ] Unit test exists whose name states the rule and whose failure message would identify it.

### 22.6 Per new notification kind
- [ ] Kind added to the enum and to the table in 12.4 with recipient, trigger, title, dedupe key.
- [ ] Emitted from exactly one service method, after the primary write, through `NotificationsService.notify`.
- [ ] Recipient derived from the entity, never from the request.
- [ ] Unit test asserting kind and recipient; for job-driven kinds, a dedupe test (run twice, one row).
- [ ] `notificationLink.ts` maps the kind to a route; `NotificationItem` renders a title for it.
- [ ] Seed includes at least one row of the kind.

### 22.7 Per new UI component or page
- [ ] Folder `Name/` with `Name.tsx`, `Name.css`, `index.ts`; sub-components in nested folders with the same structure; `make components` passes.
- [ ] Only MUI components (path imports) plus structural HTML; no `sx`, `style`, `styled`, emotion; `make lint` passes.
- [ ] CSS file: root class = component name in kebab-case; inner rules nested under it; colours via `--mui-palette-*`; no hex values.
- [ ] Data through a hook in `api/hooks/`; `LoadingState` and `ErrorState` handled.
- [ ] `data-testid` on the page root, every interactive element, and every list item (18.5 naming).
- [ ] Unit test if the component has logic.
- [ ] Route registered in `Router` and guarded by `RoleGate` with the correct role.
- [ ] E2E spec covers the user flow the page enables, using only `data-testid` locators and the seed manifest for data.
- [ ] Smoke procedure 16.5 executed for every role that can reach the page.

### 22.8 Step completion gate (run in this order; all must pass)
1. [ ] `make check` (typecheck, lint, depcruise, components, audit, unit tests, web unit tests)
2. [ ] `make test-int`
3. [ ] `make test-e2e` (always from step 4 onwards)
4. [ ] `make openapi-check && make client-check`
5. [ ] Seed updated and `make reset` succeeds from an empty volume
6. [ ] Smoke procedure 16.5 via Playwright MCP for every affected role, including the unread badge counts
7. [ ] Section 7, 10, 12.4, 16.4 of this document updated if the step added rules, endpoints, kinds, or seed rows
8. [ ] `docs/PROGRESS.md` ticked; Known gaps updated
9. [ ] One commit per step, Conventional Commit subject, body listing the spec sections implemented

### 22.9 Never
- Never run `node`, `pnpm`, `npx`, `playwright`, or `psql` on the host; every command goes through `make`.
- Never edit a committed migration.
- Never accept `clinicId` from a request body or query for owner or vet routes.
- Never catch errors in a controller.
- Never let a repository method on a clinic-scoped table omit `clinicId`, except `AllClinics` methods used by jobs.
- Never call another service from a service, except `NotificationsService`.
- Never call `fetch` or the generated client from a component.
- Never use `sx`, `style`, `styled()`, emotion, CSS modules, or a CSS preprocessor.
- Never create a `.tsx` file outside a component folder, except `main.tsx`.
- Never mock the project's own modules in integration tests; use the real database and the fake provider/publisher.
- Never use `page.waitForTimeout` in e2e tests.
- Never leave `.only` or `.skip` in a test.
- Never write `TODO` in code; use Known gaps.
- Never tick a step with a failing, skipped, or missing test.
- Never hard-code a seed id, email, or password outside `manifest.json`.

`scripts/audit.sh` mechanically checks what it can of this list: `sx=`/`style=` in `.tsx`; `process.env` outside `common/config.ts`; `console.log` in `src/`; `: any`, `as any`, `as unknown as`; `.only(`/`.skip(` in tests; `TODO`/`FIXME`; `AllClinics(` outside `jobs/` and `domain/repositories/`; `fetch(` outside `frontend/src/api/`; `waitForTimeout(` in `e2e/`; `clinicId: Type.…` in a request schema instead of the named `AdminClinicId` / `AdminArticleClinicId`; any comment in shell, Docker, compose, Makefile, env, nginx, SQL migration or HTML files. It exits non-zero on any hit and prints file and line.

### 22.10 Final acceptance (step 24)
- [ ] Fresh clone → `make reset` → `make test-all` is green with nothing but docker, compose, make, and git installed.
- [ ] Every route in section 10 appears in `backend/openapi.json` with request and response schemas.
- [ ] Every rule in section 7 has a unit test whose name contains the rule.
- [ ] Every notification kind in 12.4 has an emitting code path, a unit test, a seed row, and a link mapping.
- [ ] All nine credentials in 16.3 log in via the smoke procedure and land on the stated route with the stated badge count.
- [ ] Sam Rivers at north-paws sees Luna only; Sam Rivers at south-tails sees Biscuit only.
- [ ] `make job-vaccination-reminders` run twice creates exactly one new notification for a freshly seeded database (dedupe).
- [ ] `make audit` and `make components` are clean.
- [ ] ADRs 0001–0008 exist and match the code.
- [ ] `docs/PROGRESS.md` has every step ticked and Known gaps either empty or explicitly accepted by a human reviewer.
