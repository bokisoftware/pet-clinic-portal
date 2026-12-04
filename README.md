# Pet Portal

A veterinary practice platform: a pet owner portal, a clinic portal and an admin console over five
services in three languages, joined by Kafka.

> **A non-commercial demo.** Every clinic, person and pet is fictional. The demo needs no sign-up,
> no email leaves the machine and payments run in test mode. Please don't enter real personal or
> medical information.

**Live demo: [petclinicportal.com](https://petclinicportal.com)**. "Explore a sample clinic" opens a
private copy of a seeded clinic, with no sign-up.

License: MIT ([`LICENSE`](LICENSE)).

| Clinic portal | Owner portal on a phone | Guide | Telemetry |
|---|---|---|---|
| ![Today in the clinic portal](docs/images/clinic-today.png) | ![Owner home on a phone](docs/images/owner-home-phone.png) | ![Guide](docs/images/tour.png) | ![Grafana dashboard](docs/images/grafana.png) |

## Scope

The project deliberately carries more architecture than one clinic needs: a transactional outbox,
Kafka, CloudEvents with shared contracts, three languages, local and hosted models, telemetry. A
real clinic would be served by the api alone as a modular monolith. The services are here to show
how the seams are cut and tested.

## Where to look

| Area | Start with |
|---|---|
| TypeScript api | `services/portal/src/app.ts` (wiring), `services/portal/src/features/appointments/appointments.service.ts`, `services/portal/src/db/migrations/0006_event_triggers.sql` (outbox triggers) |
| React | `frontend/src/components/layout/AppShell/AppShell.tsx`, `frontend/src/app/theme.ts`, `frontend/src/portals/vet/pages/TodayPage/TodayPage.tsx`, `frontend/src/lib/guide.ts` |
| Web contract | `services/gateway/merge-openapi.sh`, `frontend/openapi-ts.config.ts`, `frontend/src/api/queryClient.ts`, `frontend/src/lib/bodyResolver.ts` |
| .NET billing | `services/billing/src/Billing.Core/Services/AppointmentBillingHandler.cs`, `.../Services/InvoiceScheduler.cs` |
| .NET campaigns | `services/campaigns/src/Campaigns.Core/Services/CampaignDispatcher.cs`, `.../Services/TrackingService.cs` |
| Python insights | `services/insights/src/insights/no_show_model/model.py`, `.../events/detector.py`, `.../records/extraction.py` |
| Python documents | [`services/documents/README.md`](services/documents/README.md) and its PDF rendering |
| AI | `services/portal/src/common/ai/` (provider interface, agents, budgets, feature catalog), `services/portal/src/features/ai-settings/` (switches and the gate) |
| Demo sandboxes | `services/portal/src/features/demo/demo.repository.ts` (`SKIP LOCKED` leasing), `services/portal/src/db/seed/rebuild.ts`, `tools/seedgen/` |
| Quality gates | `Makefile`, `e2e/tests/layout/`, [`e2e/README.md`](e2e/README.md) |
| Deployment | `docker-compose.yml`, `compose/`, `deploy/cloudflare/`, [`deploy/README.md`](deploy/README.md) |
| Security | [`SECURITY.md`](SECURITY.md), [threat model](docs/threat-model.md) |
| Design reasoning | [`docs/decisions.md`](docs/decisions.md): outbox, delivery, ordering, failures, contracts, the monolith trade-off |

Each service has its own README with its endpoints, events and tests; [`services/README.md`](services/README.md)
compares them.

## Architecture

```mermaid
flowchart LR
  browser[Browser] --> gateway[gateway: nginx]
  gateway --> web[web: React, static files]
  gateway -->|/api/v1| api[api: Node 24, Fastify]
  gateway -->|/api/billing| billing[billing: .NET 10]
  gateway -->|/api/campaigns| campaigns[campaigns: .NET 10]
  gateway -->|/api/insights| insights[insights: Python 3.12, FastAPI]
  gateway -->|/api/documents| documents[documents: Python 3.12, FastAPI]
  api --> pg[(Postgres + pgvector)]
  api -->|outbox relay| kafka{{Kafka}}
  kafka --> billing
  kafka --> insights
  kafka --> documents
  kafka --> campaigns
  documents -->|service token| billing
  documents -->|service token| api
  campaigns -->|service token| api
  campaigns -->|SMTP| mailpit[Mailpit]
  billing --> kafka
  insights --> kafka
  campaigns --> kafka
  kafka -->|invoices, insights, campaign messages| api
  billing --> billingdb[(billing db)]
  campaigns --> campaignsdb[(campaigns db)]
  insights --> insightsdb[(insights db)]
  documents --> documentsdb[(documents db)]
  api --> llm[models: llama.cpp or OpenRouter]
  insights --> llm
```

| Service | Stack | Owns |
|---|---|---|
| `api` (`services/portal/`) | TypeScript, Fastify 5, Drizzle | clinics, users, pets, appointments, records, messaging, knowledge, notifications, the assistant and agents |
| `gateway` (`services/gateway/`) | nginx | the single entry point; serves the merged OpenAPI document at `/api/openapi.json` |
| `web` (`frontend/`) | React 19, MUI 7, TanStack Query | the three portals |
| `billing` (`services/billing/`) | C#, ASP.NET Core, EF Core | price lists, invoices, payments |
| `campaigns` (`services/campaigns/`) | C#, ASP.NET Core controllers, EF Core, MailKit | campaigns to pet owners (in-app and email), opens and clicks, unsubscribes, transactional email |
| `insights` (`services/insights/`) | Python, FastAPI, scikit-learn | no-show risk, weight trends, demand forecasts, records import from PDF |
| `documents` (`services/documents/`) | Python, FastAPI, WeasyPrint, pydicom | uploaded photos, PDFs and DICOM scans, letterheads, PDF invoices and visit reports |

No service reads another service's database. The api writes domain events in the same transaction
as the change (Postgres triggers into an outbox table) and a relay publishes them to Kafka as
CloudEvents. Billing turns completed visits into invoices; insights and documents build their own
projections from the same events. Their events (`invoice.issued`, `insight.weight_anomaly`,
`insight.no_show_risk`, `campaign.message`) come back to the api as notifications. The contract,
with JSON Schemas that all three languages test against, is in [`contracts/`](contracts/README.md).

## Running it

Needs Docker with Compose. Nothing is installed on the host.

```sh
cp services/portal/.env.example services/portal/.env
cp .env.example .env
make reset              # databases and Kafka from scratch, migrate, seed
make up                 # dev: api in watch mode and Vite, on http://localhost:7401
make serve              # production images, on http://localhost:7400
```

`make up` and `make serve` can run side by side on the same database, Kafka and services; a change
shows in dev at once and in the production build after `make serve-app`. Restart the production api
or web with `make serve-app`, never a bare `docker compose up`, which drops the switches below.

Three switches in the root `.env` change what starts:

| Switch | Effect |
|---|---|
| `AI=local` (default) or `AI=openrouter` | models in Docker (llama.cpp, needs an NVIDIA GPU with 16 GB) or hosted through OpenRouter with `OPENROUTER_API_KEY`. `AI_PROVIDER=fake` in `services/portal/.env` runs without any model. |
| `DEMO=1` | the public demo: sandbox clinics, the demo bar, budgets |
| `TELEMETRY=1`, `ERRORS=1`, `ANALYTICS=1` | Grafana with Tempo, Loki and Prometheus; GlitchTip; Umami |
| `PUBLIC=1` | settings for a site reachable from the internet, see [Public site](#public-site) |

### Ports

Everything the stack publishes sits between 7400 and 7450 and moves with the variable in brackets
(see `.env.example`). All but the two web apps bind to `BIND_ADDR`, 127.0.0.1 by default.

| What | Address |
|---|---|
| Web, production build | http://localhost:7400 (`WEB_PORT`) |
| API docs, merged OpenAPI document | http://localhost:7400/api/docs, `/api/openapi.json` |
| Web and api, dev | http://localhost:7401 (`WEB_DEV_PORT`), http://localhost:7402 (`API_DEV_PORT`), debugger on 127.0.0.1:7403 |
| Postgres | 127.0.0.1:7410 (`DB_PORT`); databases `pet_portal`, `billing`, `campaigns`, `insights`, `documents` |
| Kafka, Kafka UI | 127.0.0.1:7411, http://localhost:7412 |
| Mailpit UI, SMTP | http://localhost:7420/mailpit, 127.0.0.1:7421 |
| Models: chat, embeddings, reranker | 127.0.0.1:7430, :7431, :7432 |
| Grafana, Umami, GlitchTip | http://127.0.0.1:7440, :7445, :7450 |

## Seeded data and accounts

`make reset` loads four clinics of 100 patients each with their history of visits, records,
invoices, conversations and notifications, and bookings three months ahead. `tools/seedgen` (Python)
generates it deterministically; billing, insights and documents build their own data by replaying
the events, which takes about ten minutes after a reset. Every seeded password is `Passw0rd!`.

| Role | Log in at | Email |
|---|---|---|
| admin | `/admin/login` | `admin@test.com` |
| vet, clinic manager (Northpaw), also administrator | `/login` or `/admin/login` | `ann.james@test.com` |
| vet (Northpaw) | `/login` | `ben.carter@test.com` |
| vet, clinic manager (Southtail) | `/login` | `william.clark@test.com` |
| vet (Southtail) | `/login` | `laura.miller@test.com` |
| owner (Max, Pepper) | `/portal/north-paws` | `mia.walker@test.com` |
| owner (Luna) | `/portal/north-paws` | `sam.rivers@test.com` |
| owner (Rocky, Kiwi) | `/portal/south-tails` | `noah.reed@test.com` |
| owner (Biscuit) | `/portal/south-tails` | `sam.rivers@test.com` |

Owner and vet accounts exist per clinic: Sam Rivers has one account at each clinic.

## Logging in and signing up

The landing page is at `/`, the clinic login at `/login`, a clinic's pet owner login at
`/portal/<clinic>` and the admin login at `/admin/login`.

- **A login link.** The login form asks for the email alone; "Continue with email" sends a link
  that works once, for 15 minutes. Locally the email lands in Mailpit.
- **Email and password.** "Log in with password" on the same form. A forgotten password is reset by
  an emailed link. A new password needs 10 characters and a zxcvbn score of 3, checked against the
  person's name and email.
- **Google or Microsoft.** Off until the provider's client id and secret are in the root `.env`;
  then a "Continue with …" button appears on the login, sign-up and register forms. It logs in an
  existing account with that email; anyone else lands on the sign-up form with the email filled in.

Anyone can create a clinic at `/signup` and becomes its manager; pet owners register at their
clinic's portal. Neither needs a password: without one the account is created, nobody is logged in,
and a login link goes to the email. A client the clinic added gets in through an invite link the vet
creates (valid 7 days, one use); registering with that email instead is refused, so knowing
someone's email is not enough to see their pet's records.

| Provider | `.env` | Redirect URI to register with the provider |
|---|---|---|
| Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | `<PUBLIC_BASE_URL>/api/v1/auth/sign-in/google/callback` |
| Microsoft | `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID` | `<PUBLIC_BASE_URL>/api/v1/auth/sign-in/microsoft/callback` |

`PUBLIC_BASE_URL` must be the address people open the app at; emailed links and provider redirects
use it.

## What each portal does

- **Pet owners:** home with pets, next visits and what is due; a pet page with a weight chart,
  records by category, appointments, invoices and files; booking on one page, starting on the first
  day with a free time; messages with the clinic, with photos; paying an invoice on its own page in
  test mode; care articles; an assistant that answers from the pet's records, invoices and the
  clinic's articles, with links to its sources.
- **Vets:** Today (own visits, requests to confirm, likely no-shows, invoices to issue); a calendar
  by day and week; booking at the desk; patients with an AI history summary, records in categories,
  visit notes refined into prose or SOAP, medication search, files with X-ray (DICOM) previews,
  visit report PDFs and records import from a PDF; a shared inbox with assignment and an AI draft
  reply that is never sent by itself; billing with revenue for any period; campaigns for a clinic
  manager; settings for the clinic, team, prices, documents and AI features.
- **Admins:** an overview with figures per clinic for any period; clinics with revenue, demand
  forecast, no-shows, lapsed clients, team, patients and settings; a knowledge base editor with AI
  drafts; analytics with a console that answers questions with database look-ups; campaigns;
  administrators. A vet can also be an administrator and switch between the two.

Every portal has light and dark themes and ten accent colours, saved on the device.

## Demo mode

With `DEMO=1`, "Explore a sample clinic" on the landing page (or `/demo`) leases the visitor a
private sandbox clinic: 120 patients, two vets, and a few people with a scripted history. The demo
bar switches between the vet, a pet owner and the admin of that clinic, shows the AI requests left
and opens the Guide, a list of walkthroughs that run on react-joyride (`frontend/src/lib/guide.ts`).
`/demo/how-it-works` and `/demo/ai` explain the demo and list every AI feature.

How the pool works:

- Ten sandboxes are seeded (`demo-01` to `demo-10`). `demo_sandboxes` holds the pool and each
  lease, `demo_sessions` the visitor's session and AI call count.
- A lease slides on every real request and ends after ten idle minutes or at `POST /demo/end`.
  Background polling does not count, so a tab left open does not keep a clinic.
- A used clinic is marked dirty and rebuilt from the seed before anyone else gets it
  (`services/portal/src/db/seed/rebuild.ts`), so the next visitor never sees what the last one
  wrote. Data the other services hold for that clinic (an invoice paid, a campaign sent) stays
  until `make demo-reset`, which rebuilds everything and is meant to run nightly.
- Opening the demo in a second browser leases a different clinic.

Switched off for demo visitors: password and role changes, creating or deactivating a clinic,
staff changes, and uploads (the upload sheet opens and refuses at the last step; record import
takes only the bundled sample letter). Email goes to Mailpit, which a visitor can open read-only
from the Guide, filtered to their own clinic.

| Setting | Default | Meaning |
|---|---|---|
| `DEMO_LEASE_MINUTES` | 10 | idle minutes before a session ends |
| `DEMO_SESSIONS_PER_IP_HOUR` | 6 | new sessions per network per hour |
| `DEMO_SANDBOXES` | 10 | demo clinics that can be in use at once (at most the 10 that are seeded) |
| `DEMO_AI_SESSION_CALLS` | 10 | AI requests per demo session, which is one demo clinic |
| `DEMO_AI_IP_DAILY_CALLS` | 120 | model calls per network per day |
| `DEMO_AI_DAILY_CALLS`, `DEMO_AI_DAILY_USD` | 3000, 2 | model calls and dollars per day for everyone |
| `Campaigns__DemoCampaignLimit` | 5 | campaigns a demo session can send |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` | empty | Cloudflare Turnstile on the start button; off when empty |

When a budget is spent, AI features answer from canned text; responses carry
`x-ai-fallback: budget` and the demo bar says so.

## Public site

`PUBLIC=1` in the root `.env` is for a deployment behind HTTPS that strangers can reach. It adds
`compose/public.yml` to `make serve` and:

- sets the login cookie's `Secure` flag;
- binds the gateway to 127.0.0.1, so only a reverse proxy or tunnel on the same host reaches it;
- makes the gateway answer 404 for the test inbox (`/mailpit/`) and for the API documentation and
  OpenAPI documents, and hides the Guide's "Demo inbox" link;
- refuses to run without `SEED_PASSWORD`. The fixed accounts are then seeded with that password
  instead of the one printed above. Use at least 12 characters and run `make reset` after
  changing it;
- refuses to run without `POSTGRES_PASSWORD`, the password of the stack's Postgres user (letters
  and digits). Postgres stores it when the database volume is first created, so set it before the
  first `make serve` on that host.

`COOKIE_SECURE=true` alone switches only the cookie flag.

Behind Cloudflare, set `DEMO_TRUST_CF_IP=true`: sign-up limits, demo limits and the request log
then use the visitor address Cloudflare reports in `CF-Connecting-IP`, which a visitor cannot set.

`make serve` also loads `compose/local.yml` when that file exists and starts the services it
defines after the gateway. It is git-ignored, for services that belong to one host only, such as
a tunnel client.

`make deploy-web` builds the web app and publishes it to Cloudflare as static files, using the
settings in `deploy/cloudflare`. Requests under `/api/` and `/socket.io/` skip those files and go
to the gateway.

`/api/v1/health`, `/api/billing/health`, `/api/campaigns/health`, `/api/insights/health` and
`/api/documents/health` answer 200 when the service and its database are up and 503 when they are
not. `make deploy-monitor` publishes a Cloudflare Worker (`deploy/cloudflare/monitor.js`) that
fetches the five every five minutes and emails once when a service has failed two checks in a
row, and once when it is back. The address it writes to is the Worker secret `ALERT_TO`.

## AI features

Every AI feature carries a small AI mark that says what it does and links to its switch. A clinic
manager switches features for the clinic, pet owners and admins for themselves; a feature that is
off disappears from the screen and the api refuses it with 403
(`services/portal/src/features/ai-settings/ai-gate.ts`). No model is trained on the app's data.
With OpenRouter, every request asks for providers that neither train on prompts nor keep them.

| Feature | Where | How |
|---|---|---|
| Assistant | owner | retrieval with embeddings and a reranker over the clinic's articles, plus the pet's records and invoices |
| Record explanation, visit preparation | owner | plain-language text from the record or the booking |
| Booking triage | on every booking | urgency and a one-line note for the vet |
| History summary | vet patient and appointment pages | up to four lines from the records |
| Visit notes, refine notes, home care | vet appointment page | shorthand into structured records, prose or SOAP, shown side by side to accept |
| Records import | vet patient page | text from a PDF structured into records (insights) |
| Inbox triage, quick replies, draft reply | vet inbox | never sent without the vet |
| No-show risk | vet Today and calendar | logistic regression trained on the replayed history (insights) |
| Weight trend | pet pages | Theil–Sen slope, anomaly flag and a 90-day projection (insights) |
| Demand forecast, lapsed clients | admin clinic page | seasonal-naive by weekday blended with a trailing mean (insights) |
| Article and campaign drafts | admin, clinic manager | a first draft from a title or a goal |
| Briefing, dashboard findings | admin | points that must each cite a number; rules take over otherwise |
| Analytics questions | admin | tool calls over the database, shown under the answer |

The prompts are in `services/portal/src/features/*/agents/`, each next to its agent. The local
models:

```sh
hf download ggml-org/gpt-oss-20b-GGUF gpt-oss-20b-MXFP4.gguf --local-dir ~/models
hf download nomic-ai/nomic-embed-text-v1.5-GGUF nomic-embed-text-v1.5.f16.gguf --local-dir ~/models
hf download gpustack/bge-reranker-v2-m3-GGUF bge-reranker-v2-m3-FP16.gguf --local-dir ~/models
```

Set `MODELS_DIR` in `.env` to that folder. `make ai-down` frees the GPU; everything except the AI
features works without the models.

## Email

Campaign email and the transactional emails (login link, appointment confirmed, reminder, invoice
issued) go out over SMTP. Locally and in the test stacks the SMTP server is Mailpit, which catches
every email and delivers none. Sending real email is configuration only: `SMTP_HOST`, `SMTP_PORT`,
`SMTP_SECURITY`, `SMTP_USERNAME`, `SMTP_PASSWORD` and `MAIL_FROM_ADDRESS` in the root `.env`
([details](docs/email.md)). Mailpit holds every email the app sent: set
`MAILPIT_UI_AUTH=<user>:<password>` before binding it to anything but 127.0.0.1.

## Telemetry and errors

- **Telemetry (`TELEMETRY=1`).** An OpenTelemetry Collector, Tempo, Loki, Prometheus and Grafana
  with two provisioned dashboards. All five services export traces, metrics and logs. Trace context
  travels through each outbox and the Kafka `traceparent` header, so a booking is one trace from the
  api through billing and insights and back. The gateway gives every request an id, returned as
  `X-Request-Id`.
- **Errors (`ERRORS=1`).** GlitchTip (Sentry-compatible); `make errors-setup` creates the projects
  and prints the DSNs for `.env`. Neither the api nor the web app sends request bodies, headers,
  query strings or IP addresses.
- **Page analytics (`ANALYTICS=1`).** A self-hosted Umami. The app reports the route pattern only,
  with no cookies and no user id.

## Tests and quality gates

Every gate runs locally through `make`.

| Command | What |
|---|---|
| `make check` | stale-contract check, typecheck, ESLint, Stylelint, Prettier, api and web unit tests |
| `make test-int` | api integration tests against a disposable Postgres, including the outbox triggers validated against the event schemas |
| `make test-e2e` | Playwright against the production images with the fake AI provider: desktop and phone specs, axe accessibility checks, screenshot comparisons and the geometry gate |
| `make test-e2e-layout` | the geometry gate alone: every page and overlay at desktop and phone size with normal and larger fonts; fails when anything sticks out of its container or text is cut off while its row has room |
| `make test-e2e-platform` | Playwright against the whole platform: a visit becomes an invoice the owner pays, uploads and PDFs, records import |
| `make coverage` | line minimums: api 92%, web 97%, billing 90%, campaigns 90%, .NET libraries 85%, insights 85%, documents 90% |

Per service: `cd services && dotnet test services.slnx` for all .NET projects,
`make -C services/insights check` and `make -C services/documents check` for Python (ruff,
`mypy --strict`, pytest with Testcontainers).

## Commands

`make help` lists everything.

| Command | Does |
|---|---|
| `make up` / `make dev-stop` | start or stop the dev app |
| `make serve` / `make serve-app` | start the production build; rebuild only its api and web |
| `make down` / `make logs` | stop everything; follow the apis and web apps |
| `make reset` | drop the databases and Kafka, migrate, seed |
| `make migrate` / `make generate` | apply migrations; generate one from the schema |
| `make contract` | export the five OpenAPI documents and regenerate the web client and the Python models |
| `make seedgen` | regenerate the seed data after a generator change |
| `make demo-reset` | empty Mailpit, rebuild every database and sandbox, serve again |
| `make format` | Prettier in the three Node packages |

Package scripts run only inside images. To change a dependency: edit `package.json`, `make lock`,
then `make clean-deps && make up`.

## Running it elsewhere

- **Kubernetes:** `deploy/k8s` (kustomize). `make kube-up` builds the images, creates a kind cluster
  with ingress-nginx and deploys the overlay named by `KUBE_OVERLAY` (`local`, `local-demo` or
  `local-telemetry`); `deploy/k8s/overlays/cluster` is for any other cluster.
- **Podman:** `make podman-images podman-up` runs the stack as one pod.

Details in [`deploy/README.md`](deploy/README.md). Credentials, where each lives and how to change
it: [`docs/operations.md#credentials-and-secrets`](docs/operations.md#credentials-and-secrets).

## Code rules

- No comments in code; what a comment would say goes into a name, a type, a test or a README.
- Component folders have a fixed shape and a component file holds only the component
  ([`frontend/README.md`](frontend/README.md)).
- Medication search uses the UK Veterinary Medicines Directorate Product Information Database
  (`tools/meddata`), public sector information licensed under the Open Government Licence v3.0.
