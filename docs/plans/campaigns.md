# Campaigns and mail

A new .NET service, `services/campaigns`, lets admins (any clinic) and clinic managers (their own
clinic) send in-app notifications and email to a chosen group of pet owners, now or on a schedule,
and see how many were delivered, opened and clicked. It also sends a few transactional emails. The
app has no mailbox of its own and never reads mail back: the service only speaks SMTP. In every
stack we run, the SMTP server is Mailpit, which catches every email and shows it to the operator in
its own web UI; sending through a real provider is a change of configuration (see Mail below).

## Pieces

- **Mailpit** (`axllent/mailpit`, MIT) in every stack: SMTP on 1025, web UI and API on 8025. It is
  the operator's mail client for everything the app sends; visitors and users never reach it.
- **campaigns** (.NET 10, ASP.NET Core minimal API, EF Core, Postgres database `campaigns`), laid out
  and wired like `services/billing`: same JWT verification, OpenTelemetry, outbox to Kafka with the
  trace context, health endpoints, OpenAPI document, unit and integration tests, `coverage.sh` with
  the same minimum, Dockerfile, compose service, Kubernetes manifests, README. Mail goes out
  with MailKit (MIT). Due campaigns are picked up by a hosted background service every 15 seconds.
- **api** additions: an internal audience endpoint, a contact lookup, a `campaign.message`
  notification kind, a Kafka consumer for in-app campaign messages, a `notification.read` event and
  an AI draft endpoint.
- **web**: Campaigns pages for admins and clinic managers and campaign notifications in the bell.
  There is no mail page in the app.

The gateway routes `/api/campaigns/` to the service, like `/api/billing/`.

## Who can do what

| Actor | Campaigns |
|---|---|
| admin | create, send and read stats for any real clinic |
| vet with `isManager` | the same for their own clinic |
| other vet | none (403) |
| owner | none (403); receives the messages and the email |
| demo session | the sandbox manager runs campaigns for the sandbox; at most 5 sent campaigns per demo session |
| operator | reads every email in the Mailpit UI |

## Data (campaigns database)

- `campaigns`: id, clinic_id, name, status (`draft`, `scheduled`, `sending`, `sent`, `cancelled`),
  audience (jsonb filter), channels (in_app bool, email bool), subject, body (plain text, blank line
  between paragraphs), cta_label, cta_url (nullable; absolute `https` or a path inside the app),
  scheduled_at, sent_at, created_by, created_at, updated_at, demo_session (nullable).
- `deliveries`: id, campaign_id, user_id, email, display_name, channel (`in_app`, `email`), status
  (`pending`, `sent`, `failed`), sent_at, error, token (random, unique; used in tracking URLs).
- `delivery_events`: id, delivery_id, kind (`delivered`, `opened`, `clicked`, `unsubscribed`),
  link (nullable), at, user_agent (nullable, trimmed). Clicks keep every event; opens count once per
  delivery in stats.
- `unsubscribes`: user_id, clinic_id, at. An unsubscribed owner gets no campaign email from that
  clinic (in-app still arrives). Transactional email ignores it.
- `outbox` as in billing.

## Audience filter

```json
{ "species": ["dog", "cat"], "vaccinationDue": true, "noVisitForMonths": 12, "upcomingAppointment": false }
```

Every field is optional; all given fields must hold (AND). An empty filter means every active owner
of the clinic. The service resolves it through the api (below) when previewing and at send time, and
stores the recipients as deliveries at send time.

## api additions

- `POST /api/v1/internal/campaign-audience` (service token): body `{ clinicId, filter }`; returns
  `{ recipients: [{ userId, ownerId, email, displayName }] }`, active owners only, sorted by name.
  Demo sandboxes resolve normally (their owners are real rows).
- `GET /api/v1/internal/users/:id/contact` (service token): `{ userId, email, displayName, role,
  clinicId }`.
- Notification kind `campaign.message` (migration 0026 adds it to the enum). Its data:
  `{ deliveryId, campaignId, title, body, link }`; the bell shows the title and the first line.
- Consumer of `petportal.campaign.message.v1` creates that notification for `userId` in `clinicId`
  and pushes it over the socket like the other kinds.
- When a notification of kind `campaign.message` is marked read (one or all), the api writes
  `petportal.notification.read.v1` `{ notificationId, userId, deliveryId, at }` to its outbox.
- `POST /api/v1/campaigns/draft` (admin or clinic manager): body `{ clinicId, goal }` (goal: free
  text, up to 300 characters, e.g. "remind owners whose vaccination is due"); returns
  `{ name, subject, body, ctaLabel, ctaPath, audience }` from a new `campaign-draft` agent with a
  prompt in a file next to the agent, TypeBox-validated, budgeted like the other agents, and a
  deterministic answer from the fake provider. `ctaPath` must be one of the app paths the agent is
  given (book a visit, pets, appointments, invoices, messages, assistant). `audience` has the fields
  of the audience filter (`species`, `vaccinationDue`, `noVisitForMonths`, `upcomingAppointment`),
  each only when the goal asks for it; the agent is given the allowed species and month counts (3,
  6, 12, 24), and anything else the model returns is dropped, never an error.

## campaigns service HTTP (prefix `/api/campaigns`)

Staff, bearer token:

- `GET /v1/campaigns?clinicId=&status=` list, newest first, with summary counts (recipients,
  delivered, opened, clicked; delivered, opened and clicked count messages) and `people
  { recipients, delivered, opened, clicked }`, the same counted once per person (below).
- `POST /v1/campaigns` create a draft. `GET /v1/campaigns/{id}`. `PATCH /v1/campaigns/{id}` (draft or
  scheduled only). `DELETE /v1/campaigns/{id}` (draft or scheduled; sets `cancelled`).
- `GET /v1/campaigns/{id}/audience-preview` → `{ count, sample: [{ displayName, email }] }` (first
  five).
- `GET /v1/audience-preview?clinicId=…&species=…&vaccinationDue=…&noVisitForMonths=…&upcomingAppointment=…`
  → the same, for a campaign that is not
  saved yet. Same access as creating a campaign: an admin names any clinic, a manager gets their own
  (another clinic is a 403); an invalid audience is a 400.
- `POST /v1/campaigns/{id}/test` sends the email and the in-app message to the caller only, marked
  `[Test]`, not counted in stats.
- `POST /v1/campaigns/{id}/send` body `{ scheduledAt? }`: now (status `sending`, then `sent`) or later
  (`scheduled`). 409 when not a draft or scheduled; 422 when the audience is empty; 429 past the demo
  cap.
- `GET /v1/campaigns/{id}/stats` → `{ recipients, people: { recipients, delivered, opened, clicked },
  email: { sent, failed, opened, clicked, unsubscribed }, inApp: { sent, read, clicked }, rates: {
  emailOpen, emailClick, inAppRead, inAppClick }, links: [{ url, clicks, uniqueClickers }], timeline:
  [{ at, opened, clicked, read }] }` (timeline hourly for the first 48 hours, then daily). `people`
  counts each recipient once: delivered is someone with at least one sent delivery, opened is someone
  who opened the email or read the notification, clicked is someone who clicked in either channel.
  The email and in-app blocks and the rates count messages.

Recipients, bearer token:

- `POST /v1/deliveries/{id}/click` body `{ link }`: the in-app click, only by the delivery's user.

Tracking, anonymous, by delivery token:

- `GET /t/o/{token}.gif`: records `opened`, returns a 1×1 GIF, no caching.
- `GET /t/c/{token}?u=<url>`: records `clicked` for that link and redirects (302). Only URLs that
  appear in that campaign's email are allowed; anything else redirects to the app home.
- `GET /t/u/{token}` and `POST /t/u/{token}`: a small unsubscribe confirmation page and the
  unsubscribe itself.

Every link in a campaign email goes through `/t/c`, and the email carries the open pixel and an
unsubscribe link. Links point at the public base URL (`PUBLIC_BASE_URL`, default
`http://localhost:${WEB_PORT}`).

## Events

- Produced by campaigns: `petportal.campaign.message.v1` `{ deliveryId, campaignId, clinicId, userId,
  title, body, link }`; `petportal.campaign.sent.v1` `{ campaignId, clinicId, recipients }`.
- Consumed by campaigns: `petportal.notification.read.v1` (marks in-app `opened`), and for
  transactional email `petportal.appointment.confirmed.v1`, `petportal.invoice.issued.v1` and the
  appointment reminder event the api already emits. Transactional emails use the same templates,
  have no tracking pixel and no unsubscribe, and are skipped for users without an email.

## Email

HTML (`lang="en"`) from one Razor-free string template with inline styles (header with the clinic
name, body paragraphs, a button for the call to action in the app's primary colour `#1f6b62` from
`frontend/src/app/theme.ts`, footer with the unsubscribe link and "This is a demo; no real email was
sent" in demo mode) plus a plain-text part. Amounts in transactional email read like the web app's:
the symbol before the amount for EUR, GBP and USD (`€45.00`), otherwise the ISO code (`CHF 45.00`). From: `"<Clinic name>"
<MAIL_FROM_ADDRESS>`; mail without a clinic uses `MAIL_FROM_NAME`, or "Pet Portal" when that is empty.

## Mail

The campaigns service sends over SMTP with MailKit and does nothing else with mail: no mailbox, no
reading back, no Mailpit API. Every stack runs Mailpit as the SMTP server, which catches every
email and shows it to the operator in its own UI (`make mail` prints the address; `MAILPIT_UI_AUTH`
puts a login on it). Sending through a real provider is a change of the `SMTP_HOST`, `SMTP_PORT`,
`SMTP_SECURITY`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `MAIL_FROM_ADDRESS` and `MAIL_FROM_NAME`
variables, validated when the service starts. Environments, every variable, worked provider
examples, tracking and troubleshooting: [docs/email.md](../email.md).

## Web

- **Campaigns** in the admin portal (all real clinics, clinic filter) and in the vet portal for
  managers (their clinic): list with status and rates; an editor as a full page (a FormSheet on
  phones) with name, audience filter and a live recipient count with sample (from the first
  keystroke: a new campaign is counted through `GET /v1/audience-preview`, a saved one through its
  own preview after the audience is saved, both debounced), channels, subject, body, call to action,
  "Draft with AI" (goal field; fills the text and the audience, and asks first when either already
  has something), preview of the email and the notification, test send, send now or schedule; a
  detail page with a funnel of people (recipients, delivered, opened or read, clicked, each as a
  share of the recipients), per-channel rates of messages, per-link clicks (app links on the same
  origin shown as their path) and the timeline chart, reusing the admin chart components. The list's
  Opened and Clicked columns are people as a share of the recipients.
- **Bell**: a `campaign.message` notification shows the title and opens its link; the click goes to
  `POST /v1/deliveries/{id}/click` first.
- Tours: the clinic tour gets a Campaigns step for managers.
- `/demo/ai` and `docs/demo-mode.md` list "Draft a campaign with AI"; the start page's AI step stays
  as it is.

## Demo flow to support

Start the demo (manager vet) → Campaigns → "Draft with AI": "remind owners whose vaccination is due"
→ preview shows Susan Davis and others → send → switch to Susan → bell shows the message; the email is
in Mailpit (opening it there loads the pixel, its "Book a visit" goes through the click redirect) →
switch back → the campaign shows one open and one click. The platform test reads the email from
Mailpit's API in the test runner, fetches the pixel, opens the button's tracking link in Susan's
browser and checks the stats.

## Gates

All local: `make check`, `make test-int`, `cd services/campaigns && ./coverage.sh` (also part of
`make coverage`), `make test-e2e` including the geometry gate for the new pages, `make kube-check`,
and the platform suite (`make test-e2e-platform`), whose `tests/platform/campaigns.spec.ts` covers
the demo flow above.
