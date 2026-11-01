# Running the demo mode locally

The public demo is the normal stack with three switches in the root `.env`:

```sh
AI=openrouter          # or local: hosted models need OPENROUTER_API_KEY (ADR 0022)
DEMO=1                 # sandbox clinics, Try the demo, banner, budgets (ADR 0023)
TELEMETRY=1            # collector, Tempo, Loki, Prometheus, Grafana (ADR 0025)
```

```sh
make reset             # rebuild every database and Kafka, seed the 25 sandboxes
WEB_PORT=5175 make serve
```

Open http://localhost:5175 and press **Try the demo** (or go to `/demo`). Logging in and signing up
work as usual next to it. Grafana is on http://127.0.0.1:3001
(localhost only); the dashboard is under Dashboards → Pet Portal.

## Sandbox pool

- `tools/seedgen` writes 25 identical sandboxes into `generated.json` under `sandboxes`: Riverside
  Vets, Willow Lane Vets and 23 more, two vets (Dr. Maya Lindqvist manages), five owners, six pets, a year of
  history. Sam Rivera owns Biscuit (weight jumped 11% three days ago) and Miso (FVRCP booster a month
  overdue, a booster requested for the day after tomorrow, an unread thread). Jordan Blake's Pepper
  has missed four of seven visits and is booked for 08:00 tomorrow.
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
`x-ai-fallback: budget` and the banner says the AI requests are used up. Records import runs in the
insights service and should use its own OpenRouter key with a credit limit set on OpenRouter.

## What is switched off

For demo sessions: password and role changes, clinic deactivation and manager changes. Sign-up and
password login stay on for everyone else. No code
path sends email. Payments are simulated everywhere.
