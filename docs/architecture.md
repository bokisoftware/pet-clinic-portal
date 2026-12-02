# Architecture

## Purpose

A veterinary portal with three portals (owner, clinic, admin) in one React app, sharing one Node API, with Playwright end-to-end coverage.

- **Clinics** are the tenant. A clinic has staff (users with the `vet` role), owners (users with the `owner` role) and patients (pets). Owner and vet accounts exist only within a clinic: the same person with pets at two clinics has two separate accounts, one per clinic. A pet belongs to one owner and therefore to one clinic. There is no separate vet entity.
- **Owners** register with a clinic or activate an invite from it, add pets, keep records (their own weights and notes), book appointments, see invoices and files, message the clinic, and ask an AI assistant questions grounded in their pet's records and the clinic's knowledge base.
- **Vets** (clinic staff) work from a Today page, a calendar and an inbox; see pre-visit briefs and AI summaries; write visit notes that are turned into structured records; manage patients, clients, files, invoices and price lists. A vet with the manager flag also edits the clinic settings and the team and runs campaigns.
- **Admins** manage clinics, staff, administrators and the knowledge base, read an analytics dashboard and weekly briefings, run campaigns, and ask natural-language questions over clinic data. A vet can also hold admin access and switch between the clinic and the admin console.
- **Everyone** has an in-app notification inbox with real-time delivery (section 12).

Around the API, separate services own billing (.NET), campaigns and email (.NET), insights (Python) and documents (Python). They talk to the API through Kafka events and service-token HTTP calls (section 12.10). A public demo mode leases a private sandbox clinic to each visitor (section 7, Demo).

## Stack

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
| Events | Kafka (KRaft, `apache/kafka`) + `kafkajs` | transactional outbox written by Postgres triggers, CloudEvents 1.0 envelopes |
| Background jobs | `node-cron`, in-process | section 12.6 |
| Logging | Pino | structured JSON, request id on every line |
| Telemetry | OpenTelemetry (traces, metrics, logs), Sentry SDK to GlitchTip | optional compose overrides |
| Tests | Vitest | unit + integration |
| E2E | Playwright + `@axe-core/playwright` | `e2e/`, runs against the containerized stack |
| Lint/format | ESLint 9 flat config, Stylelint (frontend), Prettier | frontend rules in section 18 are enforced by ESLint |
| Package manager | pnpm | |
| Containers | Docker + Docker Compose | everything runs in containers: API, Postgres, migrations, seed, tests, lint, typecheck, audits. See section 19 |
| AI provider | behind an interface; adapters `fake`, `openai-compatible`, `openrouter` | local models in Docker by default, OpenRouter by configuration |

Frontend: React 19, Vite, TypeScript, React Router, TanStack Query, MUI v7 (path imports, CSS-variables theme), react-hook-form, Hey API (`@hey-api/openapi-ts`) for the generated contract (types, SDK, TanStack Query options, Zod schemas, MSW handlers;), `socket.io-client`, `short-uuid`, Vitest + Testing Library + MSW.

Services: billing and campaigns are .NET 10 (ASP.NET Core controllers, EF Core, Npgsql, Confluent.Kafka); insights and documents are Python 3.12 (FastAPI, SQLAlchemy, Alembic, aiokafka) and share `services/libraries/petportal-service`.

Not used: NestJS, DI containers (Awilix, tsyringe, InversifyJS), MediatR-style buses, TypeORM/Prisma/Sequelize, any agent framework, a separate vector database, GraphQL, monorepo workspace tooling (Turborepo, Nx, pnpm workspaces), CI pipelines (every gate runs locally through `make`), `sx`/`styled()`/emotion in application code, Redux or any global state library.

## Repository Layout

One repository. The Node packages (`services/portal`, `frontend`, `e2e`) each have their own `package.json`, lockfile, Dockerfile and scripts; no workspace tooling ties them together. Shared things: the root compose files, the root Makefile, `scripts/`, `contracts/`, the OpenAPI documents the frontend client generator reads, and `services/portal/src/db/seed/manifest.json` (read by e2e).

```
frontend/                     React app: owner, clinic and admin portals, route-gated by role
e2e/                          Playwright, runs against the containerized stack
services/
  gateway/                    nginx: the single entry point, and the merged OpenAPI document
  portal/                     TypeScript, Fastify: the main api
  billing/                    .NET 10: price lists, invoices, payments
  campaigns/                  .NET 10: campaigns, deliveries, tracking, transactional email over SMTP
  insights/                   Python: no-show risk, weight trends, forecasts, retention, records import
  documents/                  Python: pet and visit files, letterheads, PDF invoices and visit reports
  libraries/                  code the services share: PetPortal.* .NET libraries and the petportal-service Python library
contracts/events/             JSON Schemas of every CloudEvent, with examples
docs/                         one file per topic
deploy/
  k8s/                        kustomize base, components and overlays
  podman/                     one pod for `podman kube play`
  telemetry/                  collector, Tempo, Loki, Prometheus and Grafana configuration
tools/
  seedgen/                    Python generator of the bulk seed data and the services' demo plans
  meddata/                    Python builder of the medication index from the UK VMD product database
  referral-letter.html        source of the sample referral letter for records import
scripts/                      seed report and error-tracker setup, called from the Makefile
docker-compose.yml            db, Kafka, Mailpit, services, local models, api, web, dev containers, tools
compose/                     overrides added by the Makefile: dev, serve, test, openrouter, demo, telemetry, errors, analytics, public
Makefile                      every supported command
```

Inside `services/portal/src`: `features/` (one folder per feature with its controller, service, schema, repositories and agents), `jobs/`, `db/` (schema, migrations, seed) and `common/` (config, auth, http, observability, events, realtime, ai). Inside `frontend/src`: `app/`, `pages/` (public pages), `portals/{owner,vet,admin}/`, `components/`, `api/` (the generated client in `api/generated`), `auth/`, `realtime/` and `lib/`. `e2e/tests` is grouped by portal, plus `api/`, `a11y/`, `layout/`, `phone/`, `visual/` and `platform/`.

---

### Names

| Thing | Name | Why it differs |
|---|---|---|
| Repository | `pet-clinic-portal` | the public name of the project |
| Compose project, images, volumes | `pet-portal` | fixed in `docker-compose.yml`; renaming it would orphan the existing volumes |
| TypeScript API on disk | `services/portal` | every service is a folder under `services/` |
| TypeScript API in Compose and in these docs | `api` (`api-dev` in watch mode) | it serves `/api/v1` and the other services call it by that host name |
| Python library | `petportal-service` (import `petportal_service`) | Python package names take no hyphen inside the import |
| .NET libraries | `PetPortal.*` | .NET namespace casing |
| Postgres user and API database | `pet_portal` | SQL identifiers take no hyphen |

## Dependency Injection

Manual, in `app.ts`. No container.

- `buildDeps(config, overrides)` creates the database client, the clock, the AI provider (wrapped in `BudgetedProvider` in demo mode), the token service, every repository and every service, and returns them. `overrides` replaces the clock, publisher, provider, any repository, the billing client or the insights client.
- `buildApp({ config, overrides, errorTracker, realtimeFanout })` registers the JWT, multipart, Socket.IO and Swagger plugins and the error handler, calls `buildDeps` with a `SocketIoPublisher`, registers `/health` and `/api/v1/health`, the demo guard (demo mode only) and one plugin per controller, then starts the event platform when `EVENTS_ENABLED=true` and the scheduler when `JOBS_ENABLED=true`.
- Every service and repository is a class taking its dependencies as constructor arguments. Repositories implement an interface declared in the same file (`export interface PetsRepo` + `export class PetsRepository implements PetsRepo`); services depend on the interface.
- `buildDeps` and `buildApp` are the only places where concrete classes are instantiated. The jobs CLI (`jobs/run.ts`) uses `buildDeps` without HTTP.
- Tests call `buildApp` with fakes injected through `overrides` (`FakeClock`, `FakeProvider`, `FakePublisher`, in-memory repositories).
