# Round 5: public demo

Branch `round-5-public-demo`. Source: the "Round 5: Public Demo" brief. Same rules as before: no
comments, MUI everywhere, one component per folder, every page checked at 390 px and on a desktop,
README and ADRs updated as we go, every phase ends with its checks green and a commit. The live
deployment (laptop, tunnel, domain) is the next round; everything here runs on the local stack.

## Phase 1: OpenRouter provider (done)

`AI=openrouter` switches chat and embeddings to OpenRouter, with privacy routing, 768-dimension
embeddings, no reranker and usage recorded per day in `ai_usage`. ADR 0022.

## Phase 2: demo mode

- `DEMO_MODE=true` (api config, exposed by `GET /demo/config` for the web app).
- Off in demo mode: owner registration, clinic sign-up, invite activation and password login for
  owners and vets (visitors come in through "Try the demo"). Admin login stays for the operator,
  who puts it behind Cloudflare Access when deploying.
- Showcase clinics are read only: a hook refuses writes from any session that is neither a demo
  session nor an admin.
- Guard rails for demo sessions: password and profile email changes, role switch to admin,
  clinic deactivation, staff changes that would leave a clinic without a manager. No code path
  sends email (there is none); the README says so.
- Payments are labelled as simulated everywhere ("Simulate payment", no card fields).

## Phase 3: sandbox pool and leasing

- `tools/seedgen` adds 25 small sandbox clinics (manager vet, second vet, five owners, about a
  year of history) with the seeded states: an overdue vaccination, a weight anomaly, an unpaid
  invoice, a likely no-show tomorrow, a pending booking request, a referral PDF ready for records
  import and an unread message thread.
- `demo_sandboxes` (clinic, vet user, owner user, leased until, last leased) and `demo_sessions`
  (sandbox, hashed IP group, AI calls, tutorial progress).
- `POST /demo/start` (Turnstile when configured, at most a few sessions per IP group per hour)
  leases the least recently used free sandbox with `FOR UPDATE SKIP LOCKED` and a sliding two-hour
  expiry, and signs the visitor in as the sandbox vet with the demo session id in both tokens.
  503 "demo is busy" when every sandbox is leased.
- `POST /demo/switch` moves between the sandbox vet and owner in one click.
- Every refresh slides the lease; an expired lease ends the session.
- Nightly reset: `make demo-reset` (the same full reset as `make reset`, run by cron at 03:00 UTC
  on the host). Sandboxes are reused least recently used first during the day.
- ADR: the sandbox design.

## Phase 4: AI budgets

- Request context (AsyncLocalStorage) carries the demo session and IP group.
- A budgeted provider wraps the real one: per session, per IP group per day and global per day
  (calls and dollars). When any budget is spent it answers from the fake provider and the response
  says so; the banner shows AI requests left.
- Records import in insights uses its own OpenRouter key with a credit limit set on OpenRouter.

## Phase 5: labelling and privacy

- Banner on every page: private demo clinic, fictional data, resets nightly at 03:00 UTC, payments
  simulated, AI requests left. The same notice on the login pages, the footer and the README.
- Warnings on the assistant, visit notes, refine, records import and messaging.
- Privacy notice page linked from the footer and the login pages. No analytics, no tracking cookies.
- Logs: hashed IPs, no request bodies. MIT license.

## Phase 6: messaging additions

- Image attachments (type and size limits, re-encoded on the server, stored in Postgres like pet
  photos), read receipts shown to the sender, `petportal.message.sent.v1` written to the outbox.
- In demo mode, an owner message gets a reply from the sandbox vet after a short delay (the AI
  reply agent within budget, a scripted reply otherwise).
- Authorisation tests over every endpoint and the socket.
- ADR: real-time fan-out across api instances (Postgres LISTEN/NOTIFY).

## Phase 7: tutorials and guided scenarios

- A tour per portal (owner, vet, admin) with next, back, skip, close, progress dots, focus in the
  tooltip, Escape to skip; opens the drawer on phones. Starts on the first visit, never again once
  finished or skipped; "Restart tutorial" in settings. Progress stored on the server per demo
  session (per user outside demo mode).
- Scenarios panel with five checklists that tick themselves off from the sandbox's data: visit to
  invoice, records import, insights, messaging, ask the assistant.
- Optional "under the hood": the sandbox's recent outbox events.

## Phase 8: telemetry

- OpenTelemetry in the api (Node), billing (.NET), insights and documents (Python), exported to an
  OpenTelemetry Collector; Tempo for traces, Loki for logs, Prometheus for metrics, Grafana with
  dashboards provisioned from the repo, GlitchTip for errors. A `telemetry` compose profile.
- Trace context in the outbox row and the Kafka headers, so a booking is one trace from the api to
  billing and back.
- ADR: telemetry choices.

## Phase 9: CI

- GitHub Actions: checks, integration, services (billing, insights, documents, seedgen, meddata),
  end to end on the compose stack with the fake provider, coverage, CodeQL, Trivy, Dependabot, an
  OWASP ZAP baseline. Playwright report as an artifact on every run and on GitHub Pages from main.
- New tests: sandbox isolation, lease expiry and pool exhaustion, guard rails, budget fallback,
  messaging authorisation, tutorials, axe, visual regression at 1440 and 390 px.

## Phase 10: documentation

- README for a reviewer with two minutes; `docs/design-questions.md`; `CONTRIBUTING.md`;
  `SECURITY.md` and a threat model; a README per service; running demo mode locally.
- A gitleaks scan over the history.

## Needs the owner

Publishing (organisation, branch protection, CODEOWNERS, project board), the Turnstile keys,
Cloudflare Access for the admin console, a separate OpenRouter key with a credit limit for records
import, the video, and the legal-notice question.

## Status

Done: phases 1 to 7, 9 and 10, and the api part of phase 8 (OpenTelemetry in the api, trace
context through the outbox and Kafka headers, collector, Tempo, Loki, Prometheus, a provisioned
Grafana dashboard).

Changed on the way (ADR 0023): demo mode is optional. Sign-up, invite activation and password login
stay on, the login, sign-up and register pages offer "Try the demo" next to them, and the showcase
clinics are not read only. The banner shows the AI requests left, the vet/owner switch and a Help
menu (tour, guided scenarios, how the demo works); the nightly reset is explained on
`/demo/how-it-works`. The end-to-end stack runs the api and web with demo mode on and has no Kafka,
billing, insights or documents; the ZAP baseline runs against it.

Still open:

- Telemetry in billing (.NET), insights and documents (Python), their outboxes carrying
  `traceparent` back, GlitchTip error tracking, alerts on the global AI budget. The dev api does not
  load the telemetry SDK; only the production image exports.
- The "under the hood" events panel.
- Billing, insights and documents in the end-to-end stack, and isolation tests through billing and
  documents.
- Axe and visual regression suites in Playwright.
- Owner-approved estimates (left over from round 5 features).
