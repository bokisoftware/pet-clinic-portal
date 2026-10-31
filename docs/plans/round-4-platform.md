# Round 4: platform, UX overhaul, services

Branch `round-4-platform`. Every step ends with its checks green and a commit.

## Goals

1. Enterprise-grade UX across all three portals.
2. A believable demo: a lot more seeded data, `@test` emails, public sign-ups, demo accounts.
3. An event-driven platform: the Node API publishes domain events to Kafka through a
   transactional outbox; a .NET 10 billing service and a Python insights service consume them.
4. More AI: features in the Node API and in the Python service, all on the local models.
5. Runs on Docker Compose, Podman, and Kubernetes manifests (`podman kube play`).
6. More tests and measured coverage in every package; no comments anywhere.

## UX research that drives the overhaul

- Settings are always-editable forms grouped into sections (GitHub, Stripe, Linear). A
  contextual save bar appears once something changed, with Discard and Save, stays up when
  the save fails, and leaving with unsaved changes asks first (Shopify Polaris / App Bridge
  save bar). No read-only list with an Edit button.
- Records (a pet, a clinic, an appointment) use an object page: a header with the identity,
  key facts and actions, tabs below (SAP Fiori object page). Single values that are edited
  often are edited in place.
- Lists are data tables with search, filters, sorting and paging; on a phone they become
  card lists.
- The vet calendar is a time grid (day: one column per vet; week: one column per day), as in
  every practice management system (ezyVet, Provet Cloud); on a phone an agenda list.

## Phase 1: data and accounts (Node)

1. Seed generator: deterministic (seeded PRNG) data for 4 clinics, 12 vets, ~120 owners,
   ~200 pets, ~2 years of appointments (~3,000) with realistic status mix, records (visits
   with medications, weights, vaccinations, notes), notifications. Hand-written fixtures keep
   their ids so the e2e suite stays stable. Python generator script writes the manifest and
   data files (`tools/seedgen`, pytest-covered).
2. All seeded emails move from `*.local` to `*.test`.
3. Clinic roles: `users.is_manager`. The first vet of a clinic is its manager. Managers edit
   clinic settings and the team.
4. Public sign-up: `/signup` creates a clinic and its manager; owners keep signing up per
   clinic. `DEMO_MODE=true` shows a "Try a demo account" picker on the login pages.
5. Account settings for every user: profile and password change.

## Phase 2: event platform

1. Kafka (KRaft, `apache/kafka`) in compose, profile `platform`, on by default in `make up`.
2. Node: `outbox_events` table written in the same transaction as the change; a relay
   publishes to Kafka with retries; CloudEvents 1.0 JSON envelope (docs/contracts/events.md).
3. Node consumes `petportal.billing` and `petportal.insights` to notify users.
4. nginx and the Vite proxy route `/api/billing/` to the .NET service and
   `/api/insights/` to the Python service; both validate the Node-issued JWT (HS256).

## Phase 3: .NET 10 billing service (`services/billing`)

ASP.NET Core minimal API, EF Core + Npgsql (own database `billing`), Confluent.Kafka,
idempotent consumer (processed events table), its own outbox for `invoice.*` events,
price list per clinic, invoices built from completed appointments and visit medications,
mock payment, OpenAPI, health checks, xUnit tests, Dockerfile.

## Phase 4: Python insights service (`services/insights`)

FastAPI + pydantic, SQLAlchemy (read-only access to the portal DB through a read role plus
its own `insights` schema), aiokafka consumer, scikit-learn.

- No-show risk per upcoming appointment (logistic regression trained on history).
- Weight trend per pet: robust slope, anomaly flag, 90-day projection.
- Clinic demand forecast: appointments per weekday for the next weeks.
- Records import: text from an uploaded PDF (pypdf), structured into records by the local
  LLM, returned for the vet to confirm.
- Retrieval evaluation harness for the assistant (pytest, hit rate and MRR).
- pytest with coverage, ruff, mypy --strict, Dockerfile.

## Phase 5: more AI in the Node API

- Discharge instructions: an owner-friendly summary generated from a completed visit.
- Vet: draft a reply to an owner's appointment request reason (triage note already exists).
- Owner assistant can answer billing questions from the pet's invoices.

## Phase 6: UX overhaul (React)

Shared building blocks: `PageHeader`, `ObjectHeader`, `SettingsLayout` + `SettingsSection`
+ `SaveBar` (dirty tracking, discard, navigation blocker), `DataTable` (search, filters,
sort, paging, phone card list), `EmptyState`, `FieldRow`.

- Vet: Today (agenda, requests to confirm, follow-ups due, vaccinations due), calendar
  time grid, patients table, patient object page with tabs (Overview, Records,
  Appointments, Invoices, Insights), appointment object page with a status action bar,
  settings (General, Hours, Team, Owner portal, Billing prices) with the save bar.
- Owner: Home (pets, next appointment, what is due), pet object page with tabs, booking
  stepper with real free slots, appointments, invoices, assistant, account.
- Admin: clinics table, clinic object page with tabs, users, knowledge table with search,
  analytics, platform health (Kafka lag, services).
- Sign-up and demo pages.

## Phase 7: containers and deployment

- Compose works unchanged under `podman compose`.
- `deploy/k8s` (kustomize): deployments, services, config, secrets template, Kafka,
  Postgres; `make kube-play` runs it with `podman kube play`.
- `make serve` keeps working for the tailnet.

## Phase 8: tests and coverage

- Coverage reports and floors: backend and web (Vitest v8), billing (coverlet), insights
  (pytest-cov), seedgen.
- New e2e: sign-up, settings save bar and navigation guard, booking with slots, invoices,
  insights on the patient page, phone viewport project for the drawer and form pages.
- Contract tests: CloudEvents payloads validated against JSON Schemas shared by all three
  languages (`contracts/events/*.schema.json`).

## Phase 9: review and polish

Code review agents per package, fixes, `make ui-tour` at 390 and 1440, README and ADRs
(0015 Kafka and outbox, 0016 billing service in .NET, 0017 insights service in Python,
0018 Podman and Kubernetes), `make serve` on the tailnet.
