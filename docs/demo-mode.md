# Running the demo mode locally

Demo mode is the normal stack with three switches in the root `.env`:

```sh
AI=openrouter          # or local: hosted models need OPENROUTER_API_KEY (ADR 0022)
DEMO=1                 # sandbox clinics, Try the demo, banner, budgets (ADR 0023)
TELEMETRY=1            # collector, Tempo, Loki, Prometheus, Grafana (ADR 0025)
```

`DEMO=1` adds `docker-compose.demo.yml`, which sets `DEMO_MODE=true`, `TRUST_PROXY=true` and
15-minute access tokens on the api and passes the Turnstile and network settings through. The
sandboxes are seeded either way; demo mode only offers them.

```sh
make reset             # rebuild every database and Kafka, seed the 10 sandboxes
make serve
```

Open http://localhost:7400 and press **Try the demo** on the login, sign-up or register page (or
go to `/demo`); `/demo/how-it-works` explains the demo. Logging in and signing up work as usual next
to it. `make up` works too, on http://localhost:7401.

Inside the demo, the banner shows the AI requests left, a role menu to view the sandbox as the vet,
the pet owner or the admin, and a Help menu: a tour of the current portal, the guided scenarios
(checklists for each role that tick themselves off from the sandbox's data and the pages visited),
how the demo works and the AI features map. The demo admin is the sandbox's manager vet acting as
admin; the admin console then shows only that sandbox clinic.

## AI features map

`/demo/ai` (`frontend/src/pages/AiFeaturesPage`, also linked from `/demo/how-it-works` and the
banner's Help menu) lists every AI feature, where it is and which role sees it:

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
16. Draft a campaign with AI: vet (the sandbox manager) › Campaigns › Draft with AI, and admin ›
    Campaigns. The `campaign-draft` agent turns a goal such as "remind owners whose vaccination is
    due" into a name, subject, body, call to action that links to a page of the owner portal, and
    the audience (here: vaccination due).

The page also says which model runs where (local llama.cpp or OpenRouter), the per-session budget,
the canned answers as the fallback, and where the prompts are (`services/portal/src/features/*/agents/` (each prompt next to its agent)).

Grafana is on http://127.0.0.1:7440 (localhost only); the dashboard is under Dashboards → "Pet
Portal: demo health, events and AI". The api (production and dev), billing, campaigns, insights and
documents all send telemetry.

## Sandbox pool

- `tools/seedgen` writes 10 identical sandboxes into `generated.json` under `sandboxes`: Riverside
  Vets, Willow Lane Vets and 8 more (slugs `demo-01` to `demo-10`), each with two vets (Dr. Mary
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
  call count and tour progress. Leases slide while the visitor is active and end after two idle
  hours, or at once with `POST /demo/end`, which the end-to-end suite calls after every test so one
  run does not use up the pool; a new visitor gets the least recently used free sandbox.
- `make demo-reset` is the reset: it empties Mailpit, runs `make reset` and then `make serve`. On
  the machine that hosts the demo, cron runs it at 03:00 UTC every day (the entry fires hourly and
  acts only in the UTC hour 03, so it holds across daylight saving):

  ```
  0 * * * * [ "$(date -u +\%H)" = 03 ] && cd /home/bojan/projects/petportal && /usr/bin/flock -n /tmp/petportal-demo-reset.lock /usr/bin/make demo-reset >> /home/bojan/.cache/petportal-demo-reset.log 2>&1
  ```

  cron fires only while the machine (and WSL) is awake; a missed night is skipped. The
  reset's `make serve` ends with `make seed-campaigns`, which gives every sandbox one
  campaign sent eight days ago with opens, clicks and reads (see
  [email.md](email.md#seeded-campaigns)), and `make seed-documents`.

## Campaigns and email

Dr. Mary Johnson manages every sandbox, so the visitor can run campaigns for it: Campaigns →
Draft with AI → the audience preview lists Susan Davis and others → send. Switching to Susan shows
the campaign message in the bell; choosing it opens its link and counts as a click. Each sandbox
already has one campaign, "Senior pet check-ups", sent eight days before the reset with a few opens,
clicks and reads, so the campaign list and stats are not empty. Its in-app messages are older than
the bell's seven-day window, so they do not show in the bell.

Visitors see only the in-app messages. The emails (the campaign's, and the appointment
confirmations, reminders and invoices the sandbox produces) go to Mailpit, where only the operator
sees them (`make mail` prints its address; set `MAILPIT_UI_AUTH` when it is reachable from other
machines). No email leaves the machine. `make demo-reset` empties Mailpit (`make mail-clear`)
before it rebuilds the sandboxes. Links in the email point at `PUBLIC_BASE_URL` (default
`http://localhost:${WEB_PORT}`); set it to the address people open the app at. More in
[email.md](email.md).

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
| `DEMO_RELEASE_HOLD_MS` | access-token lifetime + 1 min | how long an ended demo keeps its clinic out of the pool, so tokens from that visit expire before the next visitor gets it (0 only in test stacks) |
| `DEMO_RELEASE_HOLD_MS` | access-token lifetime + 1 min | how long an ended demo keeps its clinic out of the pool, so tokens from that visit expire before the next visitor gets it (0 only in test stacks) |
| `Campaigns__DemoCampaignLimit` | 5 | campaigns a demo session can schedule or send (campaigns service; the sixth send is a 429) |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` | empty | Cloudflare Turnstile on the start button; off when empty |
| `DEMO_TRUST_CF_IP` | false | read the visitor's address from `CF-Connecting-IP` behind Cloudflare |
| `DEMO_IP_SALT` | `JWT_SECRET` | salt for the hashed network |

When a budget is spent, AI features answer from the fake provider; responses carry
`x-ai-fallback: budget` and the banner says the AI is used up. Records import runs in the insights
service outside these budgets. With `AI=openrouter` it uses the same `OPENROUTER_API_KEY`, so only
a credit limit set on that key at OpenRouter caps it.

## What is switched off

For demo sessions: password and role changes, creating or deactivating a clinic, deactivating staff
and manager changes. Sign-up and password login stay on for everyone else, and the seeded accounts
keep the password the README publishes (see the [threat model](threat-model.md)). No email leaves
the machine: campaigns and transactional email go to Mailpit, and the footer of every email says it
is a demo. Payments are simulated everywhere.
