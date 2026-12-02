# Campaigns service

.NET 10 service that sends campaigns (in-app messages and email) from a clinic to a chosen group of
pet owners, records deliveries, opens, clicks and unsubscribes, and sends the transactional emails.
It has its own Postgres database (`campaigns`), serves an HTTP API under `/api/campaigns`, and
reads no other service's data: people come from the api's internal endpoints. Email leaves over
SMTP to whatever server `Mail:*` names; in every stack of this repository that is Mailpit, which
catches it and shows it to the operator in its own UI. The service never reads mail back and does
not know Mailpit exists. The reasons for the design are under [Why it is built this way](#why-it-is-built-this-way); environments, the SMTP
settings, switching to a real provider and troubleshooting are in [`docs/email.md`](../../docs/email.md).

## Layout

Five projects under `src/` and one test project per layer under `tests/`, laid out as described in
[services/README.md](../../services/README.md). Build settings, package versions,
the SDK pin and the analyzer rules are shared with billing from `services/`. The Kafka consumer, outbox
relay, migrator, health, telemetry and JWT code comes from `services/building-blocks`.

| Project | Holds |
|---|---|
| `Campaigns.Core` | entities (`Entities/`), repository, directory and mail interfaces (`Interfaces/`), use cases, the dispatcher and tracking (`Services/`), results and options (`Models/`), HTTP DTOs and the published `petportal.campaign.*` events (`Dtos/`), exceptions (`Exceptions/`) |
| `Campaigns.Infrastructure` | EF Core (`Data/`), the messaging topology (`Messaging/`), the api directory client and service tokens, MailKit, hosted workers, health checks |
| `Campaigns.Api` | MVC controllers, JWT auth, ProblemDetails mapping, OpenTelemetry setup, `Program.cs` |

unit-test project references more than the project it tests, a file declares more than one
top-level type, or a source file has a comment.

## What it does

- **Campaigns** belong to one clinic: name, audience filter, channels (in-app, email), subject,
  plain-text body (blank line between paragraphs), optional call to action (label and an absolute
  `https` link or a path inside the app). Status: `draft`, `scheduled`, `sending`, `sent`,
  `cancelled`. Only drafts and scheduled campaigns can be edited, cancelled or sent (409 otherwise).
- **Audience** `{ species?, vaccinationDue?, noVisitForMonths?, upcomingAppointment? }`: all given
  fields must hold; empty means every active owner of the clinic. The service resolves it through
  the api's `POST /api/v1/internal/campaign-audience` for the preview and at send time, and stores
  the recipients as deliveries when the campaign goes out.
- **Sending** now (`sending`, then `sent`) or at `scheduledAt` (`scheduled`, within 90 days). A
  hosted service runs every `Campaigns__DispatchIntervalSeconds` (15) and at once after a send-now,
  under the Postgres advisory lock `hashtext('petportal.campaigns.dispatch')`, so one instance
  sends at a time. It creates one delivery per recipient and channel (no email delivery for owners
  who unsubscribed from that clinic), writes a `petportal.campaign.message.v1` event per in-app
  delivery, sends each email, then marks the campaign `sent` and writes
  `petportal.campaign.sent.v1`. After a restart it resumes from the pending deliveries. An email
  that the mail server refuses fails alone (`failed`, with the error); when the server is not
  reachable the run stops and the next one carries on.
- **Test send** (`POST .../test`) mails and messages the caller only, marked `[Test]`. Test
  deliveries are kept but never counted in stats.
- **Email**: one inline-styled HTML template (`lang="en"`) plus a text part: clinic name header,
  body paragraphs, call-to-action button in the app's primary colour, footer with the unsubscribe link and, in demo mode, "This is a
  demo; no real email was sent". From `"<Clinic name>" <Mail:FromAddress>` (mail without a clinic
  uses `Mail:FromName`, or "Pet Portal"), with a `List-Unsubscribe` header. Every link goes through `/t/c`, and the email carries the open pixel.
  Links use `PUBLIC_BASE_URL`.
- **Tracking** by the delivery's random 32-character token, anonymous:
  `GET /t/o/{token}.gif` records `opened` (email only) and returns a 1×1 GIF with `no-store`;
  `GET /t/c/{token}?u=` records `clicked` and redirects (302) when `u` is a link of that campaign's
  email, otherwise to the app home; `GET /t/u/{token}` shows a confirmation page and
  `POST /t/u/{token}` unsubscribes the user from that clinic's campaign email (in-app still
  arrives; transactional email ignores it).
- **In-app** reads come from the api: `petportal.notification.read.v1` (one or read-all) records
  `opened` once per delivery. Clicks in the bell call `POST /v1/deliveries/{id}/click`.
- **Stats** per campaign: recipients; people (recipients, delivered, opened or read, clicked, each
  person counted once across both channels); email sent, failed, opened, clicked, unsubscribed;
  in-app sent, read, clicked (each counted once per delivery); rates of messages; clicks and unique
  clickers per link; a timeline from the send time, hourly for 48 hours, then daily (at most 90
  days).
- **Transactional email** from Kafka: `petportal.appointment.confirmed.v1` (topic
  `petportal.appointments`), `petportal.invoice.issued.v1` (`petportal.billing`) and
  `petportal.appointment.reminder.v1` (`petportal.notifications`). Same template, no pixel, no
  unsubscribe; skipped for users without an email or inactive users, and for events older than
  `Campaigns__TransactionalFreshnessDays` (7), so a history replay sends nothing old.
- **SMTP**: MailKit connects to `Mail:SmtpHost`:`Mail:SmtpPort` with `Mail:SmtpSecurity`
  (`None`, `StartTls`, `SslOnConnect` or `Auto`), logs in with `Mail:SmtpUsername` and
  `Mail:SmtpPassword` only when a username is set, sends one message per connection and
  disconnects. A server that cannot be reached, or that refuses the login, stops the run (the
  deliveries stay pending for the next one); a recipient the server refuses fails that delivery.
- **Demo cap**: a caller whose token has a `demo` claim can have at most
  `Campaigns__DemoCampaignLimit` (5) campaigns of that session scheduled, sending or sent; the next
  send is a 429.
- **Consumer**: group `campaigns`, idempotent on the CloudEvents id (`processed_events` written
  with the effect). Unknown types are skipped, malformed messages logged and skipped.
- **Outbox**: like billing's (`outbox_messages`, relay to `petportal.campaigns` keyed by delivery
  or campaign id, advisory lock `hashtext('petportal.campaigns.outbox.relay')`, back-off, dead rows
  after 6 non-transient failures, the `traceparent` of the writing span).

- **Demo seed**: `dotnet Campaigns.Api.dll --seed-demo` reads a plan (JSON, `demo-campaigns.json`
  from `tools/seedgen`) from standard input and, holding the dispatcher's lock, creates for each
  clinic without campaigns the planned sent, scheduled and draft campaigns. Sent ones resolve their
  audience through the api, mail every recipient now and record deliveries, events, opens, clicks,
  in-app reads and unsubscribes with times backdated to the planned send (`Campaigns.Core/Services/DemoSeeder.cs`).
  `make seed-campaigns` runs it in the running container; more in `docs/email.md`.

## Who can do what

| Caller | Campaign endpoints | Delivery click |
|---|---|---|
| admin | any clinic (`clinicId` required to create) | own deliveries |
| demo admin (admin token with a `demo` claim) | the token's `clinicId` only; naming or opening another clinic's data is a 404 | own deliveries |
| vet who manages the clinic (checked through the api's contact endpoint) | own clinic; another clinic's campaign is a 404 | own deliveries |
| other vet, owner | 403 | own deliveries |
| service token | 403 | 403 |

## Endpoints (prefix `/api/campaigns`)

| Method and path | What |
|---|---|
| `GET /health`, `GET /api/campaigns/health` | database and Kafka; Kafka down is `Degraded` |
| `GET /openapi.json` | OpenAPI document (tracking routes are not in it) |
| `GET /v1/campaigns?clinicId=&status=` | newest first (200 at most), each with `summary { recipients, delivered, opened, clicked, people { recipients, delivered, opened, clicked } }` (messages, then people) |
| `POST /v1/campaigns` | create a draft: `{ clinicId?, name, audience, channels { inApp, email }, subject, body, ctaLabel?, ctaUrl? }` (201) |
| `GET /v1/campaigns/{id}` / `PATCH` / `DELETE` | read; edit (any subset; an empty `ctaLabel`/`ctaUrl` clears the call to action); cancel |
| `GET /v1/campaigns/{id}/audience-preview` | `{ count, sample: [{ displayName, email }] }` (first five); reads only, stores nothing |
| `GET /v1/audience-preview` | `clinicId?` and the audience filter as query values → the same for an unsaved campaign; admin any clinic (`clinicId` required), manager their own |
| `POST /v1/campaigns/{id}/test` | `{ email, inApp }`: what went to the caller |
| `POST /v1/campaigns/{id}/send` | `{ scheduledAt? }`; 409 not a draft or scheduled, 422 empty audience, 429 demo cap |
| `GET /v1/campaigns/{id}/stats` | see above |
| `POST /v1/deliveries/{id}/click` | `{ link }`, only by the delivery's user (204) |
| `GET /t/o/{token}.gif`, `GET /t/c/{token}?u=`, `GET`/`POST /t/u/{token}` | tracking, anonymous |

Errors are RFC 7807 problem details: 400 validation, 401/403 auth, 404 not visible, 409 wrong
status or a concurrent change, 422 empty audience, 429 demo cap, 502 when the api or the mail server
does not answer.

## Events

| Direction | Topic | Type | Key |
|---|---|---|---|
| produced | `petportal.campaigns` | `petportal.campaign.message.v1` `{ deliveryId, campaignId, clinicId, userId, title, body, link }` | deliveryId |
| produced | `petportal.campaigns` | `petportal.campaign.sent.v1` `{ campaignId, clinicId, recipients }` | campaignId |
| consumed | `petportal.notifications` | `petportal.notification.read.v1`, `petportal.appointment.reminder.v1` | |
| consumed | `petportal.appointments` | `petportal.appointment.confirmed.v1` (other types skipped) | |
| consumed | `petportal.billing` | `petportal.invoice.issued.v1` (other types skipped) | |

Schemas and examples: `contracts/events/`; the unit tests validate produced events against them.

## Run

```sh
docker build -t pet-portal-campaigns:dev -f campaigns/Dockerfile ..
docker run --rm --network pet-portal_default -p 8082:8080 \
  -e ConnectionStrings__Campaigns="Host=db;Database=campaigns;Username=pet_portal;Password=pet_portal" \
  -e Kafka__BootstrapServers=kafka:9092 \
  -e JWT_SECRET=... \
  -e Campaigns__ApiBaseUrl=http://api:3000 \
  -e Mail__SmtpHost=mailpit -e Mail__SmtpPort=1025 -e Mail__SmtpSecurity=None \
  -e PUBLIC_BASE_URL=http://localhost:7400 \
  pet-portal-campaigns:dev
```

`pet-portal_default` is the compose stack's network, where `db`, `kafka`, `api` and `mailpit`
resolve; `http://localhost:7400` is the stack's web (`WEB_PORT`). The image listens on 8080 as a
non-root user; `dotnet Campaigns.Api.dll --health` is its
`HEALTHCHECK`. On start it creates the database if missing and applies the migrations, retrying
until Postgres answers. The consumer, relay and dispatcher retry with back-off.

On the host, `JWT_SECRET=... dotnet run --project src/Campaigns.Api` starts the `http` launch
profile on http://localhost:7442 in the Development environment: a `campaigns_dev` database on the
stack's Postgres (7410), the dev api on 7402 for audiences and contacts, and the stack's Mailpit SMTP
on 7421. Kafka stays at its default, so this instance publishes no campaign events next to the
stack's.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `ConnectionStrings__Campaigns` | required | Npgsql connection string of the campaigns database |
| `JWT_SECRET` | required | Secret the api signs its HS256 tokens with; also signs this service's service token |
| `PUBLIC_BASE_URL` (or `Campaigns__PublicBaseUrl`) | `http://localhost:8080` | Base of every link in an email (tracking, call to action, app home) |
| `DEMO_MODE` (or `Campaigns__DemoMode`) | `false` | Adds the demo line to every email footer |
| `Campaigns__ApiBaseUrl` | `http://api:3000` | The api, for the audience and contact endpoints |
| `Campaigns__DemoCampaignLimit` | `5` | Campaigns a demo session can schedule or send |
| `Campaigns__DispatchIntervalSeconds` | `15` | How often due campaigns are picked up |
| `Campaigns__TransactionalFreshnessDays` | `7` | Older appointment and invoice events send no email |
| `Mail__SmtpHost`, `Mail__SmtpPort` | `mailpit`, `1025` | SMTP server (compose: `SMTP_HOST`, `SMTP_PORT`) |
| `Mail__SmtpSecurity` | `None` | `None`, `StartTls` (587), `SslOnConnect` (465) or `Auto`, case-insensitive (`SMTP_SECURITY`) |
| `Mail__SmtpUsername`, `Mail__SmtpPassword` | empty | SMTP login, used only when the username is set; both or neither (`SMTP_USERNAME`, `SMTP_PASSWORD`; Kubernetes: the Secret) |
| `Mail__FromAddress` | `no-reply@petportal.local` | Sender address, a plain address (`MAIL_FROM_ADDRESS`) |
| `Mail__FromName` | empty | Sender name for mail without a clinic; empty means "Pet Portal" (`MAIL_FROM_NAME`) |
| `Mail__TimeoutSeconds` | `10` | SMTP timeout |
| `Kafka__BootstrapServers` | `kafka:9092` | Broker list |
| `Kafka__ConsumerGroupId` | `campaigns` | Consumer group |
| `Kafka__CampaignsTopicPartitions`, `Kafka__CampaignsTopicReplicationFactor` | `3`, `1` | When the relay creates `petportal.campaigns` |
| `Kafka__OutboxBatchSize`, `Kafka__OutboxPollMilliseconds` | `100`, `1000` | Relay batch and idle poll |
| `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_PROTOCOL`, `OTEL_SERVICE_NAME` | unset, `http/protobuf`, `campaigns` | Telemetry as in billing: traces (HTTP, HttpClient, Npgsql inside operations, `<topic> process` and `petportal.campaigns publish` spans with Kafka `traceparent`), metrics (runtime, ASP.NET Core, HttpClient, `campaigns.outbox.backlog`) and logs |

## Test

```sh
dotnet build -warnaserror
dotnet format --verify-no-changes
dotnet test
./coverage.sh
```

Integration tests start Postgres, Kafka and Mailpit with Testcontainers (Docker must run), send
through Mailpit's SMTP and check what arrived through Mailpit's HTTP API from the test code, and
replace the api with an in-memory directory; the unit tests check the SMTP login against a small
in-process SMTP server; the api's side of the contract is tested in
`services/portal/test/integration/platform/campaigns.test.ts`. `coverage.sh` fails below `MIN_LINE_COVERAGE`
(default 90). Only `Campaigns.Api.IntegrationTests` needs Docker.

`openapi.json` is written by `dotnet build` of `Campaigns.Api`; an integration test fails when it
differs from the document the service serves. `make contract` from the repo root builds it with the
other four documents and regenerates the web client.

New migrations: `./add-migration.sh <Name>`.

## Why it is built this way

### Campaigns and mail as a separate .NET service with Mailpit

- **Own service.** `services/campaigns` is a .NET 10 ASP.NET Core service with MVC controllers, laid out like
  billing: its own database `campaigns`, EF Core migrations, the api's JWT checked with
  the shared secret, a transactional outbox relayed to Kafka with the trace context, OpenTelemetry, health endpoints and an OpenAPI document. Campaign data (campaigns, deliveries,
  delivery events, unsubscribes) changes at its own pace and has nothing to do with the clinical
  model, so it does not belong in the api's schema.
- **People and audiences stay in the api.** The service never reads the api's database. It asks
  the api over two internal endpoints with a service token (`sub ...a003`): the owners a filter
  selects (`POST /internal/campaign-audience`, with the clinic name) and one user's contact
  (`GET /internal/users/{id}/contact`, with the manager flag the JWT does not carry). Recipients
  are stored as deliveries at send time, so stats do not change when owners change later.
- **In-app messages go through the api.** The service publishes `petportal.campaign.message.v1`
  per recipient; the api turns it into a `campaign.message` notification and pushes it over the
  socket like every other kind. When such a notification is marked read (one or all), a trigger
  writes `petportal.notification.read.v1` to the api's outbox and campaigns records the read. The
  api's appointment reminders now also emit `petportal.appointment.reminder.v1` from a trigger on
  the reminder notification; both live on the new topic `petportal.notifications`.
- **Mailpit catches all mail.** MailKit sends over plain SMTP to Mailpit (`axllent/mailpit`, MIT)
  on 1025. Its web UI and API on 8025 are bound to `BIND_ADDR` and are for the operator only; the
  nightly demo reset deletes every message.
- **Tracking.** Every link in a campaign email goes through `/api/campaigns/t/c/{token}?u=`; the
  token is a random 32-character value per delivery. A click redirects only to a link that appears
  in that campaign's email (the call to action made absolute with `PUBLIC_BASE_URL`, and the links
  in the body); anything else goes to the app home, so the endpoint is not an open redirect. The
  open pixel and the unsubscribe page use the same token. Opens count once per delivery in stats;
  clicks keep every event. Transactional mail has no pixel and no unsubscribe link.
- **Scheduling.** A hosted service runs every 15 seconds (and at once after a send-now) under a
  Postgres session advisory lock, moves due scheduled campaigns to `sending`, creates deliveries,
  sends, and marks the campaign `sent` with a `petportal.campaign.sent.v1` event. A restart
  resumes campaigns left in `sending` from their pending deliveries.
- **Demo cap.** A demo session (the JWT's `demo` claim) can have five campaigns scheduled or sent;
  the sixth send is a 429.

The owner did not want an email system inside the app. What they wanted was a ready-made, Docker
based mail catcher with its own UI, catching every email in the test stacks and in the self-hosted
deployment, so that sending through a real provider is only a matter of configuration. The app
therefore has no mailbox, and the service reads no mail back.

- **The service only speaks SMTP.** It does not know which server is behind it. `Mail:SmtpHost`,
  `Mail:SmtpPort`, `Mail:SmtpSecurity` (`None`, `StartTls`, `SslOnConnect`, `Auto`; default `None`),
  `Mail:SmtpUsername` and `Mail:SmtpPassword` (it logs in only when a username is set),
  `Mail:FromAddress` (default `no-reply@petportal.local`, moved from `Campaigns:FromAddress`) and
  `Mail:FromName` (the sender name for mail without a clinic) are validated at startup. Compose maps
  them from `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURITY`, `SMTP_USERNAME`, `SMTP_PASSWORD`,
  `MAIL_FROM_ADDRESS` and `MAIL_FROM_NAME` in the root `.env`, with Mailpit as the default;
  Kubernetes keeps the host, port, security and sender in `campaigns.env` and the credentials in
  the Secret. A provider such as Postmark, Mailgun, Brevo or SES over SMTP on 587 with `StartTls`
  is a change of these values and a restart.
- **Mailpit is the operator's mail UI everywhere.** Compose binds it to `BIND_ADDR`, with optional
  basic auth from `MAILPIT_UI_AUTH` (required when it is reachable from other machines); `make mail`
  prints its address. Kubernetes reaches it with `kubectl port-forward`, or through the optional
  `mailpit-ui` component (Ingress path `/mailpit`, Mailpit's own basic auth). The podman pod
  publishes it on 127.0.0.1:8025.
- **Tests read Mailpit from the test side.** The integration tests send through a Mailpit
  container and check delivery with Mailpit's API from the test code; the platform e2e test reads
  the campaign email from Mailpit's API in the runner, fetches its open pixel and follows the
  button's tracking link.
- Demo visitors see the in-app messages in the bell; the emails are visible only to the operator.
  An operator opening a campaign email in Mailpit loads its pixel and counts as an open, as a
  recipient's mail client would.

Environments, every setting, switching to a real provider and troubleshooting are in
[`docs/email.md`](../../docs/email.md).

What follows from it:

- One more container and database in every stack (compose dev, serve and the platform e2e
  profile, Kubernetes, the podman pod). `coverage.sh` enforces the same 90% line minimum as billing
  (`make coverage`).
- Mail delivery depends on the api for every recipient lookup; when the api is down, sends wait
  for the next run.
- Campaign emails reach owners only in Mailpit. Moving to a real mail provider is configuration
  (see Changed), plus SPF and DKIM for the sender domain at the provider; bounces stay with
  the provider.
- Mailpit keeps at most 5000 messages (`MP_MAX_MESSAGES`).

## Email

Senders, Mailpit, real SMTP providers, tracking and the seeded campaigns are described in [`docs/email.md`](../../docs/email.md).
