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
that tick themselves off from the sandbox's data), how the demo works and the AI features map.

## AI features map

`/demo/ai` (`frontend/src/pages/AiFeaturesPage`, also linked from `/demo/how-it-works` and the
banner's Help menu) lists every AI feature, where it is and which role sees it:

1. Assistant with sources: owner › Assistant. Chats are saved per pet (`assistant_conversations`)
   and stay in the sandbox, like the rest of its data, until the nightly reset.
2. Pre-visit preparation: owner › Appointments.
3. Explain a record: owner › Pet › Records (lab, imaging and visit records;
   cached per
   record in `record_explanations`).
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
16. Draft a campaign with AI: vet (the sandbox manager) › Campaigns › Draft with AI, and admin ›
    Campaigns. The `campaign-draft` agent turns a goal such as "remind owners whose vaccination is
    due" into a name, subject, body, call to action that links to a page of the owner portal, and
    the audience (here: vaccination due).

The page also says which model runs where: local llama.cpp in development, OpenRouter in the hosted
demo, a per-session budget, canned answers as the fallback, and the prompts in
`backend/src/common/ai/prompts`.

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
  hours, or at once with `POST /demo/end`, which the end-to-end suite calls after every test so one
  run does not use up the pool; a new visitor gets the least recently used free sandbox.
- `make demo-reset` is the nightly reset (cron `0 3 * * *` in UTC on the host).

## Campaigns and mail

Dr. Maya Lindqvist manages every sandbox, so the visitor can run campaigns for it: Campaigns →
Draft with AI → the audience preview lists Sam Rivera and others → send. Switching to Sam shows
the message in the bell and the email at `/mail`; opening it and clicking the button shows up as one
open and one click on the campaign. Appointment confirmations, reminders and issued invoices also
send email, so the sandbox users have mail from the start.

All email goes to Mailpit (`make up` and `make serve` start it; its UI is on
http://127.0.0.1:8025 for the operator only). Each user sees only mail addressed to their own
email, through the campaigns service. `make demo-reset` empties Mailpit (`make mail-clear`) before
it rebuilds the sandboxes. Links in the mail point at `PUBLIC_BASE_URL` (default
`http://localhost:${WEB_PORT}`); set it to the public address of a hosted demo.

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
| `Campaigns__DemoCampaignLimit` | 5 | campaigns a demo session can schedule or send (campaigns service; the sixth send is a 429) |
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
keep the password the README publishes (see the threat model). No email leaves the machine: campaigns and transactional email go to Mailpit, and the footer of every email says it is a demo. Payments
are simulated everywhere.
