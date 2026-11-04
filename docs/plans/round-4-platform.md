# Round 4: platform, UX overhaul, services

Branch `round-4-platform`. Every step ended with its checks green and a commit.

## Goals

1. Enterprise-grade UX across all three portals.
2. A believable demo: generated history, `@test.com` emails, public clinic sign-up, demo accounts.
3. An event-driven platform: the Node API publishes domain events to Kafka through a
   transactional outbox; a .NET 10 billing service and a Python insights service consume them.
4. More AI, in the Node API and in the Python service.
5. Runs on Docker Compose, on Kubernetes (kind) and as a Podman pod (`podman kube play`).
6. More tests and measured coverage in every package; no comments anywhere.

## UX research that drives the overhaul

- Settings are always-editable forms grouped into sections (GitHub, Stripe, Linear). A
  contextual save bar appears once something changed, with Discard and Save, stays up when
  the save fails, and leaving with unsaved changes asks first (Shopify Polaris / App Bridge
  save bar). No read-only list with an Edit button.
- Records (a pet, a clinic, an appointment) use an object page: a header with the identity,
  key facts and actions, tabs below (SAP Fiori object page).
- Lists are data tables with search, filters, sorting and paging; on a phone they become
  card lists.
- The vet calendar is a time grid (day: one column per vet; week: one column per day), as in
  every practice management system (ezyVet, Provet Cloud); on a phone an agenda list.

## Phase 1: data and accounts (Node)

1. Seed generator: deterministic (seeded PRNG) data for the showcase clinics with about two
   years of appointments in a realistic status mix, records (visits with medications,
   weights, vaccinations, notes) and notifications. Hand-written fixtures keep their ids so
   the e2e suite stays stable. A Python generator (`tools/seedgen`, pytest-covered) writes
   the data file.
2. All seeded emails moved from `*.local` to `@test.com`.
3. Clinic roles: `users.is_manager`. The first vet of a clinic is its manager. Managers edit
   clinic settings and the team.
4. Public sign-up: `/signup` creates a clinic and its manager; owners keep signing up per
   clinic. The login pages offer a picker of seeded demo accounts.
5. Account settings for every user: profile and password change.

## Phase 2: event platform

1. Kafka (KRaft, `apache/kafka`) in compose, profile `platform`, started by `make up`.
2. Node: `outbox_events` written by database triggers in the same transaction as the change;
   a relay publishes to Kafka with retries; CloudEvents 1.0 JSON envelope (`contracts/`).
3. Node consumes `petportal.billing` and `petportal.insights` to notify users.
4. nginx and the Vite proxy route `/api/billing/` to the .NET service and
   `/api/insights/` to the Python service; both validate the Node-issued JWT (HS256).

## Phase 3: .NET 10 billing service (`services/billing`)

ASP.NET Core minimal API, EF Core + Npgsql (own database `billing`), Confluent.Kafka,
idempotent consumer (processed events table), its own outbox for `invoice.*` events,
price list per clinic, invoices built from completed appointments and visit medications,
simulated payment, OpenAPI, health checks, xUnit tests, Dockerfile.

## Phase 4: Python insights service (`services/insights`)

FastAPI + pydantic, SQLAlchemy with its own database `insights` and a projection built from
the Kafka events (it never reads the portal database), aiokafka consumer, scikit-learn.

- No-show risk per upcoming appointment (logistic regression trained on history).
- Weight trend per pet: robust slope, anomaly flag, 90-day projection.
- Clinic demand forecast: appointments per weekday for the next weeks.
- Records import: text from an uploaded PDF (pypdf, in a killable worker with page and size
  limits), structured into records by the language model, returned for the vet to confirm.
- Retrieval evaluation harness for the assistant (pytest, hit rate and MRR).
- pytest with coverage, ruff, mypy --strict, Dockerfile.

## Phase 5: more AI in the Node API

- The owner assistant answers billing questions from the pet's invoices, fetched from the
  billing service with a service token.

## Phase 6: UX overhaul (React)

Shared building blocks: `PageHeader`, `ObjectHeader`, `SettingsSection` + `SaveBar` (dirty
tracking, discard, navigation blocker), `DataTable` (search, filters, sort, paging, phone card
list), `EmptyState`.

- Vet: Today (your appointments, requests waiting for confirmation, likely no-shows, invoices
  to issue), calendar time grid with no-show risk marks and a phone agenda, patients table,
  patient object page with tabs and the weight trend, appointment object page with status
  actions, Billing page, settings (clinic, hours, team, prices, profile, password) with the
  save bar.
- Owner: Home, pets, pet page with the weight trend, booking stepper with real free slots,
  appointments, invoices with simulated payment, assistant, account.
- Admin: clinics table, clinic object page with revenue, demand forecast, team, patients and
  settings tabs, knowledge editor, analytics console.
- Sign-up page and the demo-account picker.

## Phase 7: containers and deployment

- `deploy/k8s` (kustomize): Deployments, Services, config, a secrets template, Kafka and
  Postgres StatefulSets, a migrate Job, an Ingress; `make kube-up` runs it on kind and
  `make kube-check` validates it with kubeconform.
- `deploy/podman`: the same images as one pod for `podman kube play` (`make podman-up`).
- `make serve` keeps working for the tailnet.

## Phase 8: tests and coverage

- Coverage reports and floors: backend and web (Vitest v8), billing (coverlet), insights
  (pytest-cov), seedgen; `make coverage` runs them all.
- New e2e: sign-up, settings save bar and navigation guard, booking with slots, invoices,
  insights on the patient page, a phone viewport project for the drawer and form pages.
- Contract tests: CloudEvents payloads validated against JSON Schemas shared by all three
  languages (`contracts/events/*.schema.json`).

## Phase 9: review and polish

Code review per package, fixes, `make ui-tour` at 390 and 1440, README and ADRs
(0015 Kafka and outbox, 0016 billing service in .NET, 0017 insights service in Python,
0018 Podman and Kubernetes), `make serve` on the tailnet.
