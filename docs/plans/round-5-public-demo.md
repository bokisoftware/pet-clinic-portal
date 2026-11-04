# Round 5: public demo

Branch `round-5-public-demo`. Source: the "Round 5: Public Demo" brief. Same rules as before: no
comments, MUI everywhere, one component per folder, every page checked at 390 px and on a desktop,
README and ADRs updated as we went, every phase ended with its checks green and a commit.
Everything here runs on the local stack.

## Phase 1: OpenRouter provider

`AI=openrouter` switches chat and embeddings to OpenRouter, with privacy routing, 768-dimension
embeddings, no reranker and usage recorded per day in `ai_usage`. ADR 0022.

## Phase 2: demo mode

- `DEMO_MODE=true` (api config, exposed by `GET /demo/config` for the web app). Demo mode is
  optional: sign-up, invite activation and password login stay on, and the login, sign-up and
  register pages offer "Try the demo" next to them.
- Guard rails for demo sessions: password changes, role switch to admin, clinic creation and
  deactivation, staff deactivation and changes that would leave a clinic without a manager.
- Payments are labelled as simulated everywhere ("Simulate payment", no card fields).

## Phase 3: sandbox pool and leasing

- `tools/seedgen` adds 10 small sandbox clinics (manager vet, second vet, seven owners, about a
  year of history) with the seeded states: an overdue vaccination, a weight anomaly, an unpaid
  invoice, a likely no-show tomorrow, a pending booking request, a referral PDF ready for records
  import and an unread message thread. Sandbox users get a random password at every seed, so a
  sandbox is only reachable through a lease.
- `demo_sandboxes` (clinic, vet user, owner user, leased until, last leased) and `demo_sessions`
  (sandbox, hashed IP group, AI calls, tutorial progress).
- `POST /demo/start` (Turnstile when configured, at most a few sessions per IP group per hour)
  leases the least recently used free sandbox with `FOR UPDATE SKIP LOCKED` and a sliding two-hour
  expiry, and signs the visitor in as the sandbox vet with the demo session id in both tokens.
  503 "demo is busy" when every sandbox is leased.
- `POST /demo/switch` moves between the sandbox vet and owner in one click.
- Requests slide the lease; an expired lease ends the session.
- Reset: `make demo-reset` (Mailpit emptied, then the same full reset as `make reset`). Sandboxes
  are reused least recently used first between resets.
- ADR 0023.

## Phase 4: AI budgets

- Request context (AsyncLocalStorage) carries the demo session and IP group.
- A budgeted provider wraps the real one: per session, per IP group per day and global per day
  (calls and dollars). When any budget is spent it answers from the fake provider and the response
  says so (`x-ai-fallback`); the banner shows the AI requests left.

## Phase 5: labelling and privacy

- A demo banner with the AI requests left, the vet/owner switch and a Help menu (tour, guided
  scenarios, under the hood, how the demo works); the reset and the fictional data are explained
  on `/demo/how-it-works`.
- Warnings on the assistant, visit notes, refine, records import and messaging.
- A privacy notice page linked from the footer and the login pages. No analytics, no tracking
  cookies.
- Logs: hashed IPs, no request bodies. MIT license.

## Phase 6: messaging additions

- Image attachments (type and size limits, re-encoded on the server, stored in Postgres like pet
  photos), read receipts shown to the sender, `petportal.message.sent.v1` written to the outbox.
- In demo mode, an owner message gets a reply from the sandbox vet after a short delay (the AI
  reply agent within budget, a scripted reply otherwise).
- Authorisation tests over the messaging endpoints and the socket.
- ADR 0024: real-time fan-out across api instances (Postgres LISTEN/NOTIFY).

## Phase 7: tutorials and guided scenarios

- A tour per portal (owner, vet, admin) with next, back, skip, close, progress dots, focus in the
  tooltip, Escape to skip; opens the drawer on phones. Starts on the first visit, never again once
  finished or skipped; "Restart tutorial" in settings. Progress stored on the server per demo
  session (per user outside demo mode).
- Scenarios panel with five checklists that tick themselves off from the sandbox's data: visit to
  invoice, records import, insights, messaging, ask the assistant.
- "Under the hood": the sandbox's recent outbox events.

## Phase 8: telemetry

- OpenTelemetry in the api (Node), billing and campaigns (.NET), insights and documents (Python),
  exported to an OpenTelemetry Collector; Tempo for traces, Loki for logs, Prometheus for metrics,
  Grafana with a dashboard provisioned from the repo. `TELEMETRY=1` adds the stack.
- Trace context in the outbox rows and the Kafka headers, so a booking is one trace from the api
  to billing and back.
- GlitchTip for errors from the api and the web app (`ERRORS=1`).
- ADR 0025.

## Phase 9: tests

- Sandbox isolation, lease expiry and pool exhaustion, guard rails, budget fallback, messaging
  authorisation, tutorials, axe accessibility checks, and screenshot comparisons at 1440 and
  390 px.
- A full-platform end-to-end suite (`make test-e2e-platform`) over api, web, Kafka, billing,
  insights and documents (campaigns and Mailpit joined it with the campaigns round).
- Every gate runs locally: `make check`, `make test-int`, `make test-e2e` and the pre-push hook.

## Phase 10: documentation

- README for a reviewer with two minutes; `docs/design-questions.md`; `CONTRIBUTING.md`;
  `SECURITY.md` and a threat model; a README per service; running demo mode locally
  (`docs/demo-mode.md`).
- A gitleaks scan over the history; `.gitleaksignore` lists the two accepted test fixtures.
