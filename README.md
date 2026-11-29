# Pet Portal

A veterinary practice management platform: an owner portal, a clinic portal and an admin console
over five services in three languages, joined by Kafka.

> **A non-commercial portfolio project and demo.** Every clinic, person and pet is fictional. The
> demo needs no sign-up, no email leaves the machine and payments run in test mode (no card is charged). Please don't
> enter real personal or medical information.

License: MIT ([`LICENSE`](LICENSE)).

| Clinic portal | Owner portal on a phone | Tour | Telemetry |
|---|---|---|---|
| ![Today in the clinic portal](docs/images/clinic-today.png) | ![Owner home on a phone](docs/images/owner-home-phone.png) | ![Portal tour](docs/images/tour.png) | ![Grafana dashboard](docs/images/grafana.png) |

## Why this project exists

It is a portfolio and a playground for walking through real code and a running system in an
interview. It deliberately carries more architecture than a clinic needs: a transactional outbox,
Kafka, CloudEvents with shared contracts, three languages, local and hosted models, telemetry. A
real clinic would be better served by the api alone as a modular monolith; the services are here to
show how the seams are cut and tested, not because the load demands them.

## Where to look

| Area | Start with |
|---|---|
| TypeScript api | `services/portal/src/app.ts` (wiring), `services/portal/src/features/appointments/appointments.service.ts`, `services/portal/src/db/migrations/0006_event_triggers.sql` (outbox triggers) |
| React | `frontend/src/components/layout/AppShell/AppShell.tsx`, `frontend/src/lib/guide.ts` and `frontend/src/components/layout/AppShell/GuideRunner/` (the guide), `frontend/src/app/theme.ts` (light, dark and colour themes), `frontend/src/portals/vet/pages/TodayPage/TodayPage.tsx` |
| Web contract | `services/gateway/merge-openapi.sh`, `frontend/openapi-ts.config.ts`, `frontend/src/api/clientConfig.ts`, `frontend/src/api/queryClient.ts`, `frontend/src/lib/bodyResolver.ts` |
| .NET billing | `services/billing/src/Billing.Application/Appointments/AppointmentBillingHandler.cs`, `.../Scheduling/InvoiceScheduler.cs`, [services/README.md](services/README.md) |
| .NET campaigns | `services/campaigns/src/Campaigns.Application/Campaigns/CampaignDispatcher.cs`, `.../Tracking/TrackingService.cs` |
| Python insights | `services/insights/src/insights/analytics/no_show_model.py`, `.../services/detector.py`, `.../records_import/extraction.py` |
| Python documents | `services/documents/README.md` and its PDF rendering |
| AI | `services/portal/src/common/ai/` (provider interface, agents, the budgeted provider, `features.ts` for the feature catalog), `services/portal/src/features/ai-settings/` (the switches and the gate), `frontend/src/components/ui/AiBadge/` |
| Demo sandbox | `services/portal/src/features/demo/demo.repository.ts` (`SKIP LOCKED` leasing), `services/portal/src/db/seed/rebuild.ts` (a used clinic rebuilt from the seed), `services/portal/src/features/demo/demo-guard.ts`, `tools/seedgen/src/seedgen/sandboxes.py` |
| Platform and quality gates | `docker-compose*.yml`, `Makefile`, `.githooks/pre-push`, `deploy/` |
| Security | `SECURITY.md`, `docs/README.md#threat-model` |
| Design questions | `docs/README.md#design-questions`: outbox, delivery, ordering, failures, contracts, the monolith trade-off |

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
  documents -->|service token| billing
  documents -->|service token| api
  kafka --> campaigns
  campaigns -->|service token| api
  campaigns --> kafka
  campaigns -->|SMTP| mailpit[Mailpit]
  campaigns --> campaignsdb[(campaigns db)]
  billing --> kafka
  insights --> kafka
  kafka -->|invoices, insights, campaign messages| api
  billing --> billingdb[(billing db)]
  insights --> insightsdb[(insights db)]
  documents --> documentsdb[(documents db)]
  api --> llm[local models: llama.cpp]
  insights --> llm
```

| Service | Language | Owns |
|---|---|---|
| `api` (`services/portal/`) | TypeScript, Fastify 5, Drizzle | clinics, users, pets, appointments, records, knowledge, notifications, the AI assistant and agents |
| `gateway` (`services/gateway/`) | nginx | the single entry point: routes `/api/*` and `/socket.io` to the services and everything else to `web`; serves the merged OpenAPI document at `/api/openapi.json` |
| `web` (`frontend/`) | React 19, MUI 7, TanStack Query | the three portals |
| `billing` (`services/billing/`) | C#, ASP.NET Core controllers, EF Core | price lists, invoices, payments |
| `campaigns` (`services/campaigns/`) | C#, ASP.NET Core minimal API, EF Core, MailKit | campaigns to pet owners (in-app and email), deliveries, opens and clicks, unsubscribes, transactional email; sends over SMTP only |
| `insights` (`services/insights/`) | Python, FastAPI, scikit-learn | no-show risk, weight trends, demand forecasts, records import from PDF |
| `documents` (`services/documents/`) | Python, FastAPI, WeasyPrint, pydicom | uploaded photos, PDFs and DICOM scans with previews, clinic letterheads and PDF templates, PDF invoices and visit reports |
| `mailpit` (container `axllent/mailpit`) | ready-made image | catches every email campaigns sends, with a web UI for the operator; nothing is delivered |

No service reads another service's database. The api writes domain events in the same
transaction as the change (Postgres triggers into an outbox table) and a relay publishes them to
Kafka as CloudEvents. Billing turns completed visits into invoices; insights builds its own
projection and trains its models from the same events; documents projects pets and appointments
to decide who may see which file or PDF. Their events (`invoice.issued`,
`insight.weight_anomaly`, `insight.no_show_risk`, `campaign.message`) come back to the api as
notifications. Campaigns sends every email over SMTP to Mailpit, a mail catcher with its own web
UI, so no mail leaves the machine and the operator sees everything the app sent; pointing
`SMTP_HOST` and its friends in the root `.env` at a real provider is all it takes to send for real
([`services/campaigns/README.md#email`](services/campaigns/README.md#email)). The app itself has no mail page.
The contract, with JSON Schemas that all
three languages test against, is in `contracts/`.

## First run

```sh
cp services/portal/.env.example services/portal/.env
cp .env.example .env    # set MODELS_DIR to the folder with the GGUF files (see Local AI)
make reset              # databases and Kafka from scratch, migrate, seed
make up                 # db, Kafka, the services, local models (not with AI=openrouter), api (watch) and web (vite)
```

### Ports

Every port the stack publishes sits in one block, 7400 to 7450, so it stays clear of other
projects on the same machine. Each moves with the variable in brackets in the root `.env` (see
`.env.example`).

**Production build (`make serve`)**

| What | Address |
|---|---|
| Web, reachable from other devices | http://localhost:7400 (`WEB_PORT`) |
| API docs | http://localhost:7400/api/docs (the api has no host port; the gateway routes `/api`) |
| Merged OpenAPI document | http://localhost:7400/api/openapi.json |
| Billing, campaigns, insights, documents API docs | http://localhost:7400/api/billing/openapi.json, `/api/campaigns/openapi.json`, `/api/insights/docs`, `/api/documents/docs` |

**Dev (`make up`)**

| What | Address |
|---|---|
| Web (Vite, hot reload), reachable from other devices | http://localhost:7401 (`WEB_DEV_PORT`) |
| api (watch) and its docs | http://localhost:7402, http://localhost:7402/api/docs (`API_DEV_PORT`) |
| api debugger | 127.0.0.1:7403 (`INSPECT_PORT`) |

**Shared by both**

| What | Address |
|---|---|
| Postgres | 127.0.0.1:7410 (`DB_PORT`), user/password `pet_portal`; databases `pet_portal`, `billing`, `campaigns`, `insights`, `documents` |
| Kafka broker, Kafka UI | 127.0.0.1:7411 (`KAFKA_PORT`), http://localhost:7412 (`KAFKA_UI_PORT`) |
| Mailpit UI (`make mail`), SMTP | http://localhost:7420/mailpit (`MAILPIT_PORT`), also read-only at `/mailpit/` on the gateway; 127.0.0.1:7421 (`MAILPIT_SMTP_PORT`) |
| Local models: chat, embeddings, reranker | 127.0.0.1:7430, :7431, :7432 (`LLM_PORT`, `EMBED_PORT`, `RERANK_PORT`) |
| Grafana (`TELEMETRY=1`) | http://127.0.0.1:7440 (`GRAFANA_PORT`) |
| GlitchTip (`ERRORS=1`) | http://127.0.0.1:7450 (`GLITCHTIP_PORT`) |

Everything except the two web apps binds to `BIND_ADDR`, 127.0.0.1 by default.

### What is running, and stopping it

Run these from the repo root.

| To | Command |
|---|---|
| See every container of this app, with status and ports | `docker compose ps` |
| See only the names and ports | `docker compose ps --format 'table {{.Name}}\t{{.Status}}\t{{.Ports}}'` |
| See everything Docker runs on the machine (other projects too) | `docker ps` |
| Follow the logs of both apis and both web apps | `make logs` |
| Follow one service | `docker compose logs -f api-dev` (or `api`, `web`, `billing`, …) |
| Stop only the dev app (`make up`) | `make dev-stop` |
| Stop only the production app (`make serve`) | `docker compose stop api web` |
| Stop only the local models and free the GPU | `make ai-down` |
| Stop everything (both apps and all shared services; data stays) | `make down` |
| Find what holds a port | `docker ps --filter publish=7401` or `ss -ltnp 'sport = :7401'` |

To restart the production app, use `make serve-app`, not `docker compose up`. A bare
`docker compose up` drops the AI, demo, telemetry and errors switches from the root `.env`.

### Production and dev side by side

Two copies of the app can run at the same time on the same database, Kafka, services, local
models and Mailpit:

| | Start | Web | Picks up a change |
|---|---|---|---|
| Production build | `make serve` | http://localhost:7400 (`WEB_PORT`) | only after `make serve-app` (api and web, about a minute) or `make serve` (everything) |
| Dev | `make up` | http://localhost:7401 (`WEB_DEV_PORT`) | at once: Vite hot-reloads `frontend/src`, the api restarts on every save in `services/portal/src` |

The dev pair are their own containers, `api-dev` and `web-dev` (compose profile `dev`), so neither
command replaces the other. `make up` starts the shared services only when they are not already
running and leaves them as `make serve` configured them. The usual loop: edit with `make up`
running, check the dev URL, then `make serve-app` to rebuild production. `make dev-stop` stops only
the dev pair, `make down` stops everything, and `make logs` follows both apis and both web apps.

What sharing means in practice:

- **One database.** Data created in either app shows in both. A migration (`make migrate`) changes
  the schema for both; keep migrations additive while the older build still runs.
- **One Kafka consumer group.** The two apis behave like two replicas: each event is handled once,
  by either of them, and the result lands in the shared database. Live updates reach browsers on
  both apps: the socket.io Postgres adapter relays every push between the apis with
  `LISTEN/NOTIFY` (table `socket_io_attachments` for large ones). The outbox relay runs
  in one api at a time behind an advisory lock.
- **One login cookie per browser.** Browsers do not separate cookies by port, so signing in or out
  on one URL does the same on the other in that browser. Use a second browser or a private window
  to be two people at once.
- **The other services run once.** Billing, campaigns, insights and documents are shared images;
  after changing one of them, rebuild it with `make serve`. Campaign email links point at
  `PUBLIC_BASE_URL`, the production URL when `make serve` started campaigns.

## Demo data and accounts

`make reset` loads a year of history for four showcase clinics, sized so every person's view stays
readable: two vets, about eight owners and 14 pets per clinic, three to five visits per pet over the
year with a few records each, a visit for every vet on each of the coming days, five to eight owner
conversations per clinic, a recent handful of notifications per person and saved assistant chats.
The fixed accounts (Mia Walker, both Sam Rivers, Noah Reed) get a scripted history per pet: two to
four visits with a lab or X-ray result, a message thread and a saved chat. It is generated
deterministically by `tools/seedgen` (Python), plus the 10 sandbox clinics of the demo (13 pets
each). Replaying those events gives billing its invoices: visits older than two days are issued and
paid, except one open invoice per fixed account's pet and one or two per clinic
(`services/billing/demo-billing.json`), and the last two days are drafts for the vets to issue.
Insights gets its training data and Mailpit the week's confirmation, reminder and invoice emails.
The next `make up` or `make serve` runs `make seed-campaigns` (three campaigns per showcase clinic,
one per sandbox, with opens, clicks and reads) and `make seed-documents` (lab results, X-ray
reports and vaccination certificates for the fixed accounts' pets, rendered from their visits).
`make seed-report` prints what each clinic, vet and fixed account then holds.
Every seeded password is `Passw0rd!`; sandbox users get a random password at every seed, so a
sandbox is reached only through Open the demo. A password someone sets (sign-up, registration, an
invite, a password change, a new staff member) must be at least 10 characters and score 3 of 4 on
zxcvbn, checked with the person's name and email as known words; the api refuses anything weaker
and the form shows the strength and the reason while typing.
About half of the pets have a photo (`services/portal/src/db/seed/assets/pets`, by breed, sources in
its `CREDITS.md`; the rest show the species icon), bookings run three months ahead, and every pet with a lab, imaging or vaccination
record has documents, with an X-ray picture next to each imaging report.

| Role | Log in at | Email |
|---|---|---|
| admin | `/admin/login` | `admin@test.com` |
| vet, clinic manager (North Paws) and administrator | `/` or `/admin/login` | `ann.james@test.com` |
| vet (North Paws) | `/` | `ben.carter@test.com` |
| vet, clinic manager (South Tails) | `/` | `william.clark@test.com` |
| vet (South Tails) | `/` | `laura.miller@test.com` |
| owner (Max, Pepper) | `/portal/north-paws` | `mia.walker@test.com` |
| owner (Luna) | `/portal/north-paws` | `sam.rivers@test.com` |
| owner (Rocky, Kiwi) | `/portal/south-tails` | `noah.reed@test.com` |
| owner (Biscuit) | `/portal/south-tails` | `sam.rivers@test.com` |

Anyone can create a clinic at `/signup` and becomes its manager; owners sign up at their clinic's
portal. A client the clinic added has no password until they open the invite link a vet creates on
the patient page (`/portal/<clinic>/activate`, valid 7 days, one use); signing up with that email
instead is refused, so knowing someone's email is not enough to see their pet's records.
`make seedgen` regenerates `services/portal/src/db/seed/generated.json` and
`services/campaigns/demo-campaigns.json` after a generator change (then `make format`).

## Demo mode

The public demo is optional: sign-up and password login keep working next to it, and the login,
sign-up and register pages show an "Open the demo" callout. It is the normal stack with three switches in the root `.env`:

```sh
AI=openrouter          # or local: hosted models need OPENROUTER_API_KEY
DEMO=1                 # sandbox clinics, Open the demo, banner, budgets
TELEMETRY=1            # collector, Tempo, Loki, Prometheus, Grafana
```

`DEMO=1` adds `docker-compose.demo.yml`, which sets `DEMO_MODE=true`, `TRUST_PROXY=true` and
5-minute access tokens on the api and passes the Turnstile and network settings through. The
sandboxes are seeded either way; demo mode only offers them.

```sh
make reset             # rebuild every database and Kafka, seed the 10 sandboxes
make serve
```

Open http://localhost:7400 and press **Open the demo** on the login, sign-up or register page (or
go to `/demo`); `/demo/how-it-works` explains the demo. Logging in and signing up work as usual next
to it. `make up` works too, on http://localhost:7401.

Inside the demo, the banner shows the AI requests left, a role menu to view the sandbox as the vet,
the pet owner or the admin, and the Guide. The demo admin is the sandbox's manager vet acting as
admin; the admin console then shows only that sandbox clinic.

Every role is played in the browser where the demo was opened. Opening the demo again in another
browser or on another device leases a different clinic, so the two never see each other. The demo
page, the how-it-works page and the role menu all say so.

### The guide

One Guide replaces the old portal tour and the guided scenarios. It is a list of walkthroughs
(`frontend/src/lib/guide.ts`), grouped as Start here, Running the clinic, As a pet owner, In the
admin console and AI features. Starting one switches to the right role, opens the right page and
runs on [react-joyride](https://react-joyride.com): a step either points at a control with a
highlight, or is a task the visitor does on the page while a small card stays docked out of the
way (bottom left on a desktop, folded under the top bar on a phone). Task steps tick themselves off
from the sandbox's data (`GET /api/v1/demo/scenarios`) or from the pages visited, and the
walkthrough moves on by itself. The tour around each portal starts on the first visit; outside the
demo, Settings lists the walkthroughs that need no second role.

### AI features map

`/demo/ai` (`frontend/src/pages/AiFeaturesPage`, linked from `/demo/how-it-works`, the Guide and
every AI mark) explains how an AI feature works, that data is not used to train models and how to
turn features off, and lists every AI feature, where it is and which role sees it:

1. Assistant with sources: owner › Assistant. Chats are saved per pet (`assistant_conversations`)
   and stay in the sandbox, like the rest of its data, until the next reset.
2. Pre-visit preparation: owner › Appointments.
3. Explain a record: owner › Pet › Records (lab, imaging and visit records; cached per record in
   `record_explanations`).
4. Booking triage: the api, on every booking.
5. Patient history summary: vet › Patient and the appointment brief.
6. Refine and draft visit notes: vet › Appointment › Visit notes.
7. Dictation: vet › Appointment › Visit notes (browser speech recognition, no model).
8. Home-care instructions: vet › completed visit.
9. Records import from a PDF: vet › Patient › ⋮ › Import.
10. Inbox triage and quick replies: vet › Inbox, both thread views.
11. Draft a reply: vet › Inbox.
12. Article drafts: admin › Knowledge.
13. Weekly briefing: admin › Overview.
14. Analytics questions: admin › Analytics.
15. Dashboard analysis: admin › Analytics, above the questions (three to six findings, each tied to
    the tile or chart it rests on, cached per clinic, period and day).
16. Draft a campaign: vet (the sandbox manager) › Campaigns › Draft it for me, and admin ›
    Campaigns. The `campaign-draft` agent turns a goal such as "remind owners whose vaccination is
    due" into a name, subject, body, call to action that links to a page of the owner portal, and
    the audience (here: vaccination due).

The page also says that the app talks to a model on its own server or to a hosted one, the
per-session budget and the canned answers as the fallback. The prompts are in
`services/portal/src/features/*/agents/`, each next to its agent.

Grafana is on http://127.0.0.1:7440 (localhost only); the dashboard is under Dashboards → "Pet
Portal: demo health, events and AI". The api (production and dev), billing, campaigns, insights and
documents all send telemetry.
A second dashboard, "Pet Portal: logs of every service", shows the output of every container of the
stack (Alloy reads it through the Docker socket and sends it to Loki): lines and errors per service,
gateway requests answered with 5xx, and the lines themselves, filtered by service and by text.

### Sandbox pool

- `tools/seedgen` writes 10 identical sandboxes into `generated.json` under `sandboxes`: Happy Paws
  Vets, Pawline and 8 more (slugs `demo-01` to `demo-10`), each with two vets (Dr. Mary
  Johnson manages, Dr. Thomas Brown), seven owners, 13 pets and a year of history, a visit
  for each vet today and one or two a day for the rest of the week. Susan Davis owns Biscuit (four
  visits; his weight jumped about 10% three days ago, and a saved assistant chat asks about it) and
  Miso (FVRCP booster a month overdue, a booster requested for the day after tomorrow, an unread
  thread). Each of her pets has paid invoices, one issued invoice to pay, a vaccination certificate
  and a lab or X-ray report under Files, a thread and a saved chat. Robert Wilson's Pepper has
  missed five of seven visits and is booked for 08:00 tomorrow. A few more owners wrote to the
  clinic in the last weeks. The sample referral letter for records import is
  `frontend/public/samples/referral-letter.pdf` (`make demo-assets` renders it).
- The seed shifts sandbox dates by whole days so "tomorrow" stays tomorrow; billing and insights
  build their invoices, weight anomalies and no-show scores from the replayed events, which takes
  about ten minutes after a reset (billing waits ten minutes before it issues a replayed draft, so
  records published on the other topic land on it). Billing in the compose stack issues drafts 48
  hours after the visit, pays issued invoices a day later and leaves the invoices listed in
  `services/billing/demo-billing.json` open, so a vet has the last two days' visits to issue and
  Susan has one invoice per pet to pay. `make seed-documents` (part of `make serve`) stores the
  sandbox files; `make seed-report` prints what each sandbox, vet and account holds once billing
  and documents have settled.
- In the admin portal the sandboxes are listed only under Clinics › Demo clinics; the overview,
  analytics, campaigns and knowledge views leave them out.
- `demo_sandboxes` holds the pool and each lease; `demo_sessions` holds the visitor's session, AI
  call count and tour progress. A lease slides on every real request and ends after ten idle
  minutes (`DEMO_LEASE_MINUTES`), or at once with `POST /demo/end`. Background polling (the banner,
  the unread counts) and token refresh do not count as activity, so a tab left open does not keep
  a clinic.
- A clinic that has been leased is marked `dirty` and is not handed out again until it has been
  rebuilt from the seed: `rebuildSandbox` (`services/portal/src/db/seed/rebuild.ts`) deletes the
  clinic's pets, records, appointments, conversations, messages, notifications and assistant chats
  in one transaction, loads the seeded rows again with today's dates, and resets the clinic's AI
  switches and its users' preferences. The `sandbox-rebuild` job does this every minute for clinics
  whose lease and token hold have passed, and `POST /demo/start` does it on the spot when no clean
  clinic is free. The next visitor therefore never sees what the last one wrote. What it does not
  rebuild is the other services' data for that clinic: an invoice a visitor issued or paid in
  billing and a campaign they sent stay until the nightly reset below.
- `make demo-reset` is the reset: it empties Mailpit, runs `make reset` and then `make serve`. On
  the machine that hosts the demo, cron runs it at 03:00 UTC every day (the entry fires hourly and
  acts only in the UTC hour 03, so it holds across daylight saving):

  ```
  0 * * * * [ "$(date -u +\%H)" = 03 ] && cd /home/bojan/projects/petportal && /usr/bin/flock -n /tmp/petportal-demo-reset.lock /usr/bin/make demo-reset >> /home/bojan/.cache/petportal-demo-reset.log 2>&1
  ```

  cron fires only while the machine (and WSL) is awake; a missed night is skipped. The
  reset's `make serve` ends with `make seed-campaigns`, which gives every sandbox one
  campaign sent eight days ago with opens, clicks and reads (see
  [the campaigns README](services/campaigns/README.md#seeded-campaigns)), and `make seed-documents`.

### Campaigns and email

Dr. Mary Johnson manages every sandbox, so the visitor can run campaigns for it: Campaigns →
Draft it for me → the audience preview lists Susan Davis and others → send. Switching to Susan shows
the campaign message in the bell; choosing it opens its link and counts as a click. Each sandbox
already has one campaign, "Senior pet check-ups", sent eight days before the reset with a few opens,
clicks and reads, so the campaign list and stats are not empty. Its in-app messages are older than
the bell's seven-day window, so they do not show in the bell.

The emails (the campaign's, and the appointment confirmations, reminders and invoices the sandbox
produces) go to Mailpit. A demo visitor opens it from the Guide panel ("Demo inbox"): the gateway
serves Mailpit read-only at `/mailpit/`, filtered by the link to the visitor's own demo clinic.
Every address in it is fictional. Do not run real clinics on a stack that exposes it. No email leaves the machine. `make demo-reset` empties Mailpit (`make mail-clear`)
before it rebuilds the sandboxes. Links in the email point at `PUBLIC_BASE_URL` (default
`http://localhost:${WEB_PORT}`); set it to the address people open the app at. More in
[the campaigns README](services/campaigns/README.md#email).

### Limits and budgets

| Setting | Default | Meaning |
|---|---|---|
| `DEMO_LEASE_MINUTES` | 10 | idle minutes before a session ends and its sandbox is rebuilt |
| `DEMO_SESSIONS_PER_IP_HOUR` | 6 | new sessions per network (IPv4 address or IPv6 /64) per hour |
| `DEMO_AI_SESSION_CALLS` | 40 | model calls per session |
| `DEMO_AI_IP_DAILY_CALLS` | 120 | model calls per network per day |
| `DEMO_AI_DAILY_CALLS` | 3000 | model calls per day for everyone |
| `DEMO_AI_DAILY_USD` | 2 | dollars per day for everyone, from `ai_usage` |
| `DEMO_RELEASE_HOLD_MS` | access-token lifetime + 1 min | how long an ended demo keeps its clinic out of the pool, so tokens from that visit expire before the next visitor gets it (0 only in test stacks) |
| `Campaigns__DemoCampaignLimit` | 5 | campaigns a demo session can schedule or send (campaigns service; the sixth send is a 429) |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` | empty | Cloudflare Turnstile on the start button; off when empty |
| `DEMO_TRUST_CF_IP` | false | read the visitor's address from `CF-Connecting-IP` behind Cloudflare |
| `DEMO_IP_SALT` | `JWT_SECRET` | salt for the hashed network |

When a budget is spent, AI features answer from the fake provider; responses carry
`x-ai-fallback: budget` and the banner says the AI is used up. Records import runs in the insights
service outside these budgets. With `AI=openrouter` it uses the same `OPENROUTER_API_KEY`, so only
a credit limit set on that key at OpenRouter caps it.

### What is switched off

Nothing answers a pet owner's message by itself: it waits in the Inbox for the vet. For demo sessions: password and role changes, creating or deactivating a clinic, deactivating staff
and manager changes. Sign-up and password login stay on for everyone else, and the seeded accounts
keep the password the README publishes (see the [threat model](docs/README.md#threat-model)). No email leaves
the machine: campaigns and transactional email go to Mailpit, and the footer of every email says it
is a demo. Uploads go through one sheet (Uppy, with a crop step for photos). In the demo the sheet opens and a file can be picked, and pressing Upload answers "For security reasons we don't allow image uploads in demo mode." without sending anything; the api refuses with the same sentence (record import takes only the bundled sample letter). Outside the demo every upload is checked by file signature, scanned by ClamAV, refused if it is an explicit image or a PDF with scripts or attachments, and images are re-encoded without metadata; see `services/documents/README.md`. No payment processor is connected: checkout validates the card in the browser (`card-validator`), sends no card data to the api and marks the invoice paid. A real processor's hosted fields replace `CardFields` in `PayDialog`.

## Email

The app sends campaign email and three transactional emails (appointment confirmed, appointment
reminder, invoice issued), all from the campaigns service over SMTP. In development, in the test
stacks and in the self-hosted stack (`make serve`), the SMTP server is Mailpit: it catches every
email, delivers none, and shows them in its web UI at http://localhost:7420 (`make mail` prints the
address; `make mail-clear` empties it). Its UI asks for a login when `MAILPIT_UI_AUTH=user:password`
is set in the root `.env`, which it must be whenever `BIND_ADDR` is not 127.0.0.1. On Kubernetes:
`kubectl -n petportal port-forward svc/mailpit 7420:8025`. The app itself has no mail page; demo
visitors see the in-app messages and the operator sees the emails.

Sending real email is configuration only: set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURITY`,
`SMTP_USERNAME`, `SMTP_PASSWORD` and `MAIL_FROM_ADDRESS` in the root `.env` and restart. Every
setting, two worked provider examples, tracking and troubleshooting: [`services/campaigns/README.md#email`](services/campaigns/README.md#email).

![A campaign email caught by Mailpit](docs/images/mailpit.png)

## Telemetry

`TELEMETRY=1` in the root `.env` makes `make up` and `make serve` also start an OpenTelemetry
Collector, Tempo, Loki, Prometheus and Grafana. Grafana is on http://127.0.0.1:7440
with a provisioned Pet Portal dashboard. The api, billing, campaigns, insights and documents export traces,
metrics and logs whenever `OTEL_EXPORTER_OTLP_ENDPOINT` is set, in development and production
images. Trace context travels through each service's outbox and the Kafka `traceparent` header, so
a booking is one trace from the api through billing and insights and back. The gateway gives every
request an id, sends it to the services as the trace id and returns it to the browser as
`X-Request-Id`, and writes a JSON access line per request (no query strings, no client address).
Container logs rotate at 10 MB, three files each.

## Page analytics

`ANALYTICS=1` in the root `.env` starts a self-hosted Umami (its own Postgres) on
http://127.0.0.1:7445. Create a website there, put its id in `VITE_UMAMI_WEBSITE_ID` and run
`make serve-app`. The app then reports page views through `/stats/` on its own address: the route
pattern only (`/clinic/patients/:petId`), a fixed title, and a `demo` or `live` tag. No cookies,
no user id. Without the id nothing is loaded or sent.

## Logging in

Three ways in, on every login form:

- **Email and password.** A forgotten password is reset by an emailed link.
- **A login link.** The login form asks for the email alone; "Continue with email" sends a link
  that works once, for 15 minutes. Locally the email lands in Mailpit.
- **Google or Microsoft.** Off until you set the provider's client id and secret in the root `.env`;
  then a "Continue with …" button appears on the login, sign-up and register forms. It logs in
  people who already have an account with that email. Anyone else lands on the sign-up (or the
  clinic's register) form with the email filled in.

Signing up and registering need no password either. Without one the account is created, nobody is
logged in, and a login link goes to the email; opening it logs in and confirms the email. "Set a
password" on the form adds the password field. An account made without a password gets one later
through "Forgot password?".

| Provider | `.env` | Redirect URI to register with the provider |
|---|---|---|
| Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | `<PUBLIC_BASE_URL>/api/v1/auth/sign-in/google/callback` |
| Microsoft | `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID` | `<PUBLIC_BASE_URL>/api/v1/auth/sign-in/microsoft/callback` |

`PUBLIC_BASE_URL` must be the address people open the app at, because the provider sends the browser
back to it. The landing page is at `/`, the clinic login at `/login`, a clinic's pet owner login at
`/portal/<clinic>` and the admin login at `/admin/login`.

## Error tracking

`ERRORS=1` in the root `.env` adds GlitchTip (Sentry-compatible) on http://127.0.0.1:7450
(`GLITCHTIP_PORT`), with its own Postgres and Valkey. With the stack running, `make errors-setup`
creates the admin, the organisation and one project each for the api and the web app, prints the
admin login the first time, and prints the two lines to put in `.env`:

- `SENTRY_DSN` for the api. The api runs in Docker, so the host is the container name:
  `http://<key>@glitchtip:8000/<id>`.
- `VITE_SENTRY_DSN` for the web app (`http://<key>@localhost:7450/<id>`). It is a build argument,
  so rebuild the web image after changing it. When the address points at the bundled GlitchTip the
  browser sends its reports to `/errors/` on the gateway, which forwards them, so they arrive from
  any device that can open the app. Any other address is used directly.

The api reports server errors (5xx, except "demo is busy") and the web app reports crashes; neither
sends request bodies, headers, query strings or IP addresses. With empty DSNs nothing is sent.

## Credentials and network exposure

Every password, key and secret, where it lives and how to change it:
[`docs/README.md#credentials-and-secrets`](docs/README.md#credentials-and-secrets). Every published port except
the web app binds to `BIND_ADDR` (127.0.0.1 by default), so the databases, Kafka, Mailpit, the
model servers, Grafana, GlitchTip and the debugger are not reachable from other machines. Mailpit
holds every email the app sent: before setting `BIND_ADDR` to anything but 127.0.0.1, set
`MAILPIT_UI_AUTH=<user>:<password>` in `.env` (basic auth on its UI and API).

## What each portal does

- **Owners:** home with pets, next visits and what is due; a pet page that leads with the name
  and "Book visit", with breed, sex, birth date and microchip on an About tab (the owner can rename
  a pet; the clinic keeps the rest); a weight chart, records by category (the owner adds a weight or
  a note, marked as theirs; a clinic note reaches the owner only when the vet ticks "Visible to the
  owner"), appointments with "Add to calendar" (.ics, Google, Outlook), invoices (with a PDF) and
  files; booking on one page with "Any vet" first, opening on the first day that has a free time,
  the visit length decided by the clinic; messages with the clinic, with photos, edit and delete
  of your own message for 15 minutes, and Sent, Delivered, Seen; a card checkout section on the
  invoice in test mode; care articles; an assistant that answers from the pet's records, invoices
  and the clinic's articles, with links to its sources; account settings with the look of the app
  and a switch for each AI feature.
- **Vets:** Today (own visits, requests to confirm, likely no-shows, invoices to issue); a calendar
  with a week grid and per-vet day columns; booking for a patient on the phone or at the desk
  (confirmed straight away, any vet of the clinic, the clinic's real free slots); patients, including
  adding a patient for an existing or a new client and correcting a patient's details (About tab); a portal invite link for a client the clinic
  added; a shared inbox for owner messages with assignment, close and reopen, and an AI draft
  reply (nothing is answered by itself); patient and appointment pages with the AI history summary, records in categories (visits,
  labs, imaging, procedures, allergies, ...), "Refine notes" for quick notes (prose or SOAP),
  medication search over UK-authorised veterinary medicines, files with X-ray (DICOM) previews,
  visit report PDFs, and records import from PDF; billing with revenue per month for any date
  range; settings in tabs with a save bar (Clinic, Team, Prices and documents with the clinic's currency, AI features,
  Appearance with the theme and accent colour, Account, and Guide outside the demo); a Today page with the day's
  counts, the day's visits and the next requests to confirm; a side menu that collapses to icons.
- **Admins:** an overview with the last 30 days in numbers, a row of figures per clinic and appointments per week; clinics with the briefing, revenue,
  demand forecast, no-show rates, lapsed clients, team, patients and settings; the knowledge base
  editor with AI drafts; analytics for the last 30 days, 90 days, 12 months or any two dates, with
  a console that answers questions with database look-ups; administrators; settings with the look
  of the app and a switch for each AI feature. A vet can also be an administrator and switch between the two with one click.

## Look, AI switches and the guide

- **Look.** Every portal has light, dark and "same as device", and ten colour themes (teal, ocean,
  indigo, violet, plum, rose, brick, amber, forest, graphite). `frontend/src/app/theme.ts` builds
  one MUI theme per colour with a light and a dark colour scheme; the choice is saved on the device
  (`localStorage`), not on the account. It is under Settings (clinic, admin) and Account (pet
  owner).
- **AI mark.** Every AI feature carries a small AI mark (`AiBadge`). A click opens a popover
  that names the feature, says what it does and links to the explanation page and the switches.
- **AI switches.** `GET` and `PUT /api/v1/ai/settings`. In the clinic portal a manager switches
  each feature for the whole clinic (`clinics.ai_off`); pet owners and admins switch their own
  (`users.preferences.aiOff`). A feature that is off disappears from the screen, and the api
  refuses it with 403: every AI route names its feature in its route config and one hook
  (`features/ai-settings/ai-gate.ts`) checks it. Message triage, booking triage and the
  notifications for likely no-shows and weight changes check the clinic's switch before they run.
  Records import, the no-show list and the weight flag are served by the insights service and are
  switched off in the interface only.
- **Not used for training.** The app trains no model on its data. With local models nothing leaves
  the machine; with OpenRouter every request asks for providers that neither train on prompts nor
  keep them (`data_collection: deny`, zero data retention).
- **The guide.** See [The guide](#the-guide) under Demo mode.
- **Libraries instead of hand-built parts.** The guide runs on react-joyride, every chart on
  MUI X Charts and every date field on MUI X Date Pickers with dayjs.

## Local AI

By default all model work runs on this machine. OpenRouter can take its place: put `AI=openrouter` and `OPENROUTER_API_KEY` in the root `.env`, then
`make reset` or `make reindex-knowledge`. With `AI=openrouter`, `make serve` and `make up` start no
local model and nothing uses the GPU. Only OpenRouter providers that neither store nor train on
prompts are used, and the api records tokens and cost per day in `ai_usage`.

| Feature | Where | How |
|---|---|---|
| Assistant | owner Assistant | retrieval with embeddings and a reranker over the clinic's articles, plus the pet's records and invoices (from billing) |
| Triage | when an owner books | urgency and a one-line note for the vet |
| History summary | vet patient and appointment pages | up to four lines from the records |
| Visit notes | vet appointment page | raw notes into diagnosis, medicines and follow-up |
| Records import | vet patient page | text from a PDF (insights, pypdf) structured into records by the model |
| No-show risk | vet Today and calendar | logistic regression trained on the replayed history (insights) |
| Weight trend | pet pages | Theil–Sen slope, anomaly flag and a 90-day projection (insights) |
| Demand forecast | admin clinic page | seasonal-naive by weekday blended with a trailing mean (insights) |
| Article drafts | admin knowledge | a first draft from the title |
| Analytics | admin analytics | tool calls over the database, shown under the answer |
| Refine notes | record form, visit notes | a vet's shorthand rewritten as prose or SOAP, nothing added, shown side by side to accept or ignore |
| Draft reply | clinic inbox | a reply from the thread and the pet's records, never sent without the vet |
| Weekly briefing | admin overview and clinic page | the model writes three to five points from billing, insights and api numbers; every point must cite a number, rules take over otherwise |
| Lapsed clients, weekly anomalies | admin clinic page | clients seen one to two years ago with nothing booked; last week's bookings, visits, no-shows and cancellations against a median and MAD baseline (insights) |

The local models need an NVIDIA GPU with 16 GB and the NVIDIA container runtime; `MODELS_DIR`
points at:

```sh
hf download ggml-org/gpt-oss-20b-GGUF gpt-oss-20b-MXFP4.gguf --local-dir ~/models
hf download nomic-ai/nomic-embed-text-v1.5-GGUF nomic-embed-text-v1.5.f16.gguf --local-dir ~/models
hf download gpustack/bge-reranker-v2-m3-GGUF bge-reranker-v2-m3-FP16.gguf --local-dir ~/models
```

They take about 14 GB of VRAM; `make ai-down` frees the GPU, and everything except the AI features
keeps working without them. `AI_PROVIDER=fake` in `services/portal/.env` switches to the offline provider
the tests use. `make -C services/insights eval-retrieval BASE_URL=http://localhost:7402` scores the
assistant's retrieval against the dev api: hit@k and MRR.

## Reference data

Medication search uses the UK Veterinary Medicines Directorate Product Information Database,
converted by `tools/meddata` into `services/portal/src/db/seed/medications.json` and searched in
Postgres with trigram matching; no query leaves the machine. `make meddata` rebuilds it from the
latest file. Contains public sector information licensed under the Open Government Licence v3.0.

## Running it elsewhere

- **Production images on the tailnet:** `make serve` runs the gateway in front of the built
  frontend, the API (`NODE_ENV=production`) and the services on `0.0.0.0:${WEB_PORT}`; any device on the tailnet opens
  `http://<tailscale-ip>:${WEB_PORT}`. The connection is plain HTTP inside WireGuard, so
  `docker-compose.serve.yml` sets `COOKIE_SECURE=false`. `make up` runs the dev app next to it (see
  "Production and dev side by side"). Every email goes
  to Mailpit on `BIND_ADDR`:`MAILPIT_PORT` (`make mail` prints it); a self-hosted deployment that
  exposes it must set `MAILPIT_UI_AUTH`, and one that should send real mail sets the `SMTP_*` and
  `MAIL_FROM_*` variables instead ([`services/campaigns/README.md#email`](services/campaigns/README.md#email)).
- **Kubernetes:** `deploy/k8s` (kustomize). Needs `kubectl` (1.37) and `kind` (0.33) on the host.
  `make kube-up` builds the images, creates a kind cluster with ingress-nginx and deploys the
  overlay named by `KUBE_OVERLAY` (`local` by default; `local-demo` for demo mode, `local-telemetry`
  for the telemetry stack) at http://petportal.localtest.me:18080; every run re-seeds.
  `make kube-check` validates the three local overlays with kubeconform; `make kube-down` deletes
  the cluster.
  All three local overlays have been deployed and smoke-tested on kind (web, api, login, billing,
  insights and documents health, invoices from events, the demo, Grafana). Any other cluster:
  `deploy/k8s/overlays/cluster`. Details in `deploy/README.md`.
- **Podman:** `make podman-images podman-up` runs the stack as one pod with `podman kube play` at
  http://localhost:8088.

## Tests and quality gates

| Command | What |
|---|---|
| `make check` | a stale-contract check, typecheck, lint (ESLint, Stylelint, Prettier, types only in `.types.ts`, no copied enum values, size and complexity limits), layer rules (dependency-cruiser), component structure, copied code (jscpd), the audit script, api and web unit tests |
| `make test-int` | api integration tests against a disposable Postgres, including the outbox triggers validated against the event schemas |
| `make test-e2e` | Playwright against the production images of the api and web with demo mode on and the fake AI provider: desktop and phone specs, axe accessibility checks on every main page at both sizes (serious and critical findings fail), screenshot comparisons at 1440 and 390 px, and the geometry gate (`tests/layout/`) at desktop and phone size with normal and 10% larger fonts; Kafka, billing, campaigns, insights and documents are not in that stack, so specs that need billing mock it |
| `make test-e2e-platform` | Playwright against the whole platform (Kafka, billing, campaigns with Mailpit, insights, documents, a stub model): a visit becomes an invoice the owner pays, uploads and PDFs, records import from the sample letter |
| `make test-e2e-snapshots` | regenerate the screenshot baselines inside the Playwright container |
| `make test-e2e-layout` | the geometry gate alone: every page and overlay at desktop and phone size with normal and 10% larger fonts; fails when anything sticks out of its card, dialog, menu or the screen, or text is cut off while its row has room |
| `make serve-app` | rebuild and restart only the api and web of the serve stack with the same switches as `make serve` |
| `make hooks` | point git at `.githooks`, whose pre-push runs `make check` and `make test-e2e-layout` |
| `make coverage` | coverage with enforced line minimums: api 92% (unit + integration), web 97%, .NET libraries 85%, billing 90%, campaigns 90%, insights 85%, documents 90%, seedgen 90%, meddata 95% |
| `make seedgen-check` / `make meddata-check` | ruff, mypy and pytest for the two Python tools |
| `make ui-tour` | screenshots of every page of the running dev stack at 1440 and 390 px; fails on console errors |

Billing: `cd services/billing && ./coverage.sh` (xUnit, Testcontainers Postgres and Kafka).
Campaigns: `cd services/campaigns && ./coverage.sh` (xUnit, Testcontainers Postgres, Kafka and Mailpit).
Libraries: `cd services/libraries && ./coverage.sh` (the shared .NET code, measured over every .NET test);
`make -C services/libraries/petportal-service check` for the Python library.
All .NET projects in one go: `cd services && dotnet test services.slnx`; only the
`*.Api.IntegrationTests` projects need Docker.
Insights: `make -C services/insights check` (ruff, mypy --strict, pytest with Testcontainers).
Documents: `make -C services/documents check` (same tools; PDF tests need Pango on the host, which
the image ships).

All gates run locally. After `make hooks`, every push runs `make check` and `make test-e2e-layout`
first.

## Commands

Run `make help` for the full list.

| Command | Does |
|---|---|
| `make up` / `make dev-stop` | start or stop the dev app (`api-dev`, `web-dev` and the two contract watchers) next to the production build |
| `make serve` / `make serve-app` | start the production build; rebuild only its api and web |
| `make down` / `make logs` | stop everything; follow both apis and both web apps |
| `make reset` | drop the databases and Kafka, migrate, seed |
| `make migrate` / `make seed` / `make generate` | apply migrations, reload seed data, generate a migration |
| `make contract` / `make contract-check` | export the five OpenAPI documents, regenerate the web client with Hey API and the Python record and invoice models (`petportal_service.contracts`); fail when any of it differs from what is committed (the first step of `make check`) |
| `make openapi` / `make client` / `make python-contract` | the three parts of `make contract`: export the documents in containers (billing and campaigns through `dotnet build` in the .NET SDK image); regenerate `frontend/src/api/generated`; regenerate the Python models from the portal and billing documents with datamodel-code-generator |
| `make ai-up` / `make ai-down` | start or stop the local models |
| `make reindex-knowledge` | re-embed the knowledge base after changing the embedding model |
| `make demo-reset` / `make demo-assets` | the demo reset (`make mail-clear`, `make reset`, then `make serve`, which seeds the campaigns); render the sample referral letter offered for records import |
| `make seed-campaigns` | seed the demo campaigns into the running campaigns service (`make up` and `make serve` run it; clinics that already have campaigns are skipped) |
| `make mail` / `make mail-clear` | print the Mailpit UI address; delete every message in Mailpit (with `MAILPIT_UI_AUTH` when set) |
| `make seedgen` / `make meddata` | regenerate the seed data; rebuild the medication list |
| `make lock` / `make clean-deps` | regenerate lockfiles; drop the `node_modules` volumes after a lockfile change |

Package scripts run only inside images. To change a dependency: edit `package.json`, `make lock`,
then `make clean-deps && make up`.

## Debugging

- **API:** the dev container runs `tsx watch --inspect=0.0.0.0:9229`, published on
  127.0.0.1:7403 only; attach with `localRoot: ${workspaceFolder}/services/portal/src`,
  `remoteRoot: /app/src`.
- **Events:** Kafka UI at http://localhost:7412 shows topics, messages and consumer lag; the api's
  `outbox_events` table shows what is waiting to be published.
- **Playwright:** traces for failed tests are in `e2e/report/test-results/`, the HTML report in
  `e2e/report/html/`.

## Code rules

- No comments anywhere: ESLint, Stylelint, Roslyn and Python tokenizer tests, and
  `scripts/audit.sh` fail the build on one.
- The UI: Figtree, a sidebar that becomes a drawer on a phone, forms as
  full-screen pages on a phone, enterprise patterns (data tables, object pages with tabs,
  always-editable settings with a save bar), status as a coloured dot.
- Layer rules in the api are checked by dependency-cruiser; every page is checked at 390 px and on
  a desktop.
