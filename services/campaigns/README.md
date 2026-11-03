# Campaigns service

.NET 10 service that sends campaigns (in-app messages and email) from a clinic to a chosen group of
pet owners, records deliveries, opens, clicks and unsubscribes, sends the transactional emails and
serves each user's mailbox. It has its own Postgres database (`campaigns`), serves an HTTP API
under `/api/campaigns`, and reads no other service's data: people come from the api's internal
endpoints, mail goes to and comes from Mailpit. Design: ADR 0026; spec: `docs/plans/campaigns.md`.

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
  demo; no real email was sent". From `"<Clinic name>" <no-reply@petportal.local>`, with a
  `List-Unsubscribe` header. Every link goes through `/t/c`, and the email carries the open pixel.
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
- **Mailbox**: `GET /v1/mailbox` looks up the caller's email through the api's contact endpoint,
  searches Mailpit (`/api/v1/search?query=to:"..."`) and keeps messages whose `To` holds exactly
  that address; `GET /v1/mailbox/{id}` is a 404 unless the message is in that list, then marks it
  read in Mailpit. Mailpit's snippet starts with the HTML header (clinic name and subject); the
  mapping strips a leading sender name and subject, whitespace-tolerant, so it starts at the body.
- **Demo cap**: a caller whose token has a `demo` claim can have at most
  `Campaigns__DemoCampaignLimit` (5) campaigns of that session scheduled, sending or sent; the next
  send is a 429.
- **Consumer**: group `campaigns`, idempotent on the CloudEvents id (`processed_events` written
  with the effect). Unknown types are skipped, malformed messages logged and skipped.
- **Outbox**: like billing's (`outbox_messages`, relay to `petportal.campaigns` keyed by delivery
  or campaign id, advisory lock `hashtext('petportal.campaigns.outbox.relay')`, back-off, dead rows
  after 6 non-transient failures, the `traceparent` of the writing span).

## Who can do what

| Caller | Campaign endpoints | Mailbox and delivery click |
|---|---|---|
| admin | any clinic (`clinicId` required to create) | own mail |
| vet who manages the clinic (checked through the api's contact endpoint) | own clinic; another clinic's campaign is a 404 | own mail |
| other vet, owner | 403 | own mail |
| service token | 403 | 403 |

## Endpoints (prefix `/api/campaigns`)

| Method and path | What |
|---|---|
| `GET /health`, `GET /api/campaigns/health` | database and Kafka; Kafka down is `Degraded` |
| `GET /openapi.json` | OpenAPI document (tracking routes are not in it) |
| `GET /v1/campaigns?clinicId=&status=` | newest first (200 at most), each with `summary { recipients, delivered, opened, clicked, people { recipients, delivered, opened, clicked } }` (messages, then people) |
| `POST /v1/campaigns` | create a draft: `{ clinicId?, name, audience, channels { inApp, email }, subject, body, ctaLabel?, ctaUrl? }` (201) |
| `GET /v1/campaigns/{id}` / `PATCH` / `DELETE` | read; edit (any subset; an empty `ctaLabel`/`ctaUrl` clears the call to action); cancel |
| `POST /v1/campaigns/{id}/audience-preview` | `{ count, sample: [{ displayName, email }] }` (first five) |
| `POST /v1/audience-preview` | `{ clinicId?, audience }` → the same for an unsaved campaign; admin any clinic (`clinicId` required), manager their own |
| `POST /v1/campaigns/{id}/test` | `{ email, inApp }`: what went to the caller |
| `POST /v1/campaigns/{id}/send` | `{ scheduledAt? }`; 409 not a draft or scheduled, 422 empty audience, 429 demo cap |
| `GET /v1/campaigns/{id}/stats` | see above |
| `GET /v1/mailbox`, `GET /v1/mailbox/{id}` | `{ items: [{ id, from, subject, snippet, receivedAt, read }] }`; `{ id, from, to, subject, receivedAt, html, text }` |
| `POST /v1/deliveries/{id}/click` | `{ link }`, only by the delivery's user (204) |
| `GET /t/o/{token}.gif`, `GET /t/c/{token}?u=`, `GET`/`POST /t/u/{token}` | tracking, anonymous |

Errors are RFC 7807 problem details: 400 validation, 401/403 auth, 404 not visible, 409 wrong
status or a concurrent change, 422 empty audience, 429 demo cap, 502 when the api or Mailpit does
not answer.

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
docker build -t pet-portal-campaigns:dev -f src/Campaigns.Api/Dockerfile .
docker run --rm -p 8082:8080 \
  -e ConnectionStrings__Campaigns="Host=db;Database=campaigns;Username=pet_portal;Password=pet_portal" \
  -e Kafka__BootstrapServers=kafka:9092 \
  -e JWT_SECRET=... \
  -e Campaigns__ApiBaseUrl=http://api:3000 \
  -e Mail__SmtpHost=mailpit -e Mail__MailpitUrl=http://mailpit:8025 \
  -e PUBLIC_BASE_URL=http://localhost:8080 \
  pet-portal-campaigns:dev
```

The image listens on 8080 as a non-root user; `dotnet Campaigns.Api.dll --health` is its
`HEALTHCHECK`. On start it creates the database if missing and applies the migrations, retrying
until Postgres answers. The consumer, relay and dispatcher retry with back-off.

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
| `Campaigns__FromAddress` | `no-reply@petportal.local` | Sender address |
| `Campaigns__TransactionalFreshnessDays` | `7` | Older appointment and invoice events send no email |
| `Mail__SmtpHost`, `Mail__SmtpPort` | `mailpit`, `1025` | SMTP server (plain, no TLS) |
| `Mail__MailpitUrl` | `http://mailpit:8025` | Mailpit's HTTP API, for the mailbox |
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

Integration tests start Postgres, Kafka and Mailpit with Testcontainers (Docker must run) and
replace the api with an in-memory directory; the api's side of the contract is tested in
`backend/test/integration/campaigns.test.ts`. `coverage.sh` fails below `MIN_LINE_COVERAGE`
(default 90). A unit test fails on any comment in `src/` or `tests/`.

`openapi.json` is checked by an integration test against the document the service serves;
`UPDATE_OPENAPI=1 dotnet test tests/Campaigns.IntegrationTests --filter OpenApi_document` (or
`make campaigns-openapi` from the root) rewrites it, then `make client` regenerates
`frontend/src/api/campaigns.generated.ts`.

New migrations: `./add-migration.sh <Name>`.
