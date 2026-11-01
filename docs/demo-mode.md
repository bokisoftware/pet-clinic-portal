# Running the demo mode locally

The public demo is the normal stack with three switches in the root `.env`:

```sh
AI=openrouter          # or local: hosted models need OPENROUTER_API_KEY (ADR 0022)
DEMO=1                 # sandbox clinics, Try the demo, banner, budgets (ADR 0023)
TELEMETRY=1            # collector, Tempo, Loki, Prometheus, Grafana (ADR 0025)
```

`DEMO=1` adds `docker-compose.demo.yml`, which sets `DEMO_MODE=true`, `TRUST_PROXY=true` and
15-minute access tokens on the api and passes the Turnstile and network settings through. The
sandboxes are seeded either way; demo mode only offers them.

```sh
make reset             # rebuild every database and Kafka, seed the 40 sandboxes
WEB_PORT=5175 make serve
```

Open http://localhost:5175 and press **Try the demo** on the login, sign-up or register page (or
go to `/demo`); `/demo/how-it-works` explains the demo. Logging in and signing up work as usual next
to it. `make up` works too, on the dev port.

Inside the demo, the banner shows the AI requests left, a button to view the sandbox as the vet or
as the pet owner, and a Help menu: a tour of the current portal, the guided scenarios (checklists
that tick themselves off from the sandbox's data) and how the demo works.

Grafana is on http://127.0.0.1:3001 (localhost only); the dashboard is under Dashboards → Pet
Portal. Only the api sends telemetry so far, and only from the production image that `make serve`
runs.

## Sandbox pool

- `tools/seedgen` writes 40 identical sandboxes into `generated.json` under `sandboxes`: Riverside
  Vets, Willow Lane Vets and 38 more (slugs `demo-01` to `demo-40`), each with two vets (Dr. Maya
  Lindqvist manages), five owners, six pets and a year of history. Sam Rivera owns Biscuit (weight
  jumped about 10% three days ago) and Miso (FVRCP booster a month overdue, a booster requested for
  the day after tomorrow, an unread thread). Jordan Blake's Pepper has missed five of seven visits
  and is booked for 08:00 tomorrow. The sample referral letter for records import is
  `frontend/public/samples/referral-letter.pdf` (`make demo-assets` renders it).
- The seed shifts sandbox dates by whole days so "tomorrow" stays tomorrow; billing and insights
  build their invoices, weight anomalies and no-show scores from the replayed events, which takes a
  few minutes after a reset.
- `demo_sandboxes` holds the pool and each lease; `demo_sessions` holds the visitor's session, AI
  call count and tour progress. Leases slide while the visitor is active and end after two idle
  hours; a new visitor gets the least recently used free sandbox.
- `make demo-reset` is the nightly reset (cron `0 3 * * *` in UTC on the host).

## Limits and budgets

| Setting | Default | Meaning |
|---|---|---|
| `DEMO_LEASE_MINUTES` | 120 | idle time before a sandbox is handed on |
| `DEMO_SESSIONS_PER_IP_HOUR` | 6 | new sessions per network (IPv4 address or IPv6 /64) per hour |
| `DEMO_AI_SESSION_CALLS` | 40 | model calls per session |
| `DEMO_AI_IP_DAILY_CALLS` | 120 | model calls per network per day |
| `DEMO_AI_DAILY_CALLS` | 3000 | model calls per day for everyone |
| `DEMO_AI_DAILY_USD` | 2 | dollars per day for everyone, from `ai_usage` |
| `DEMO_REPLY_DELAY_MS` | 4000 | delay before the sandbox vet answers an owner message |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` | empty | Cloudflare Turnstile on the start button; off when empty |
| `DEMO_TRUST_CF_IP` | false | read the visitor's address from `CF-Connecting-IP` behind Cloudflare |
| `DEMO_IP_SALT` | `JWT_SECRET` | salt for the hashed network |

When a budget is spent, AI features answer from the fake provider; responses carry
`x-ai-fallback: budget` and the banner says the AI is used up. Records import runs in the insights
service outside these budgets. With `AI=openrouter` it uses the same `OPENROUTER_API_KEY`; a public
deployment should give it its own key with a credit limit set on OpenRouter.

## What is switched off

For demo sessions: password and role changes, creating or deactivating a clinic, deactivating staff
and manager changes. Sign-up and password login stay on for everyone else, and the seeded accounts
keep the password the README publishes (see the threat model). No code path sends email. Payments
are simulated everywhere.
