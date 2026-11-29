# Campaigns service

.NET 10 service that sends campaigns (in-app messages and email) from a clinic to a chosen group of
pet owners, records deliveries, opens, clicks and unsubscribes, and sends the transactional emails.
It has its own Postgres database (`campaigns`), serves an HTTP API under `/api/campaigns`, and
reads no other service's data: people come from the api's internal endpoints. Email leaves over
SMTP to whatever server `Mail:*` names; in every stack of this repository that is Mailpit, which
catches it and shows it to the operator in its own UI. The service never reads mail back and does
not know Mailpit exists. The reasons for the design are under [Why it is built this way](#why-it-is-built-this-way); environments, the SMTP
settings, switching to a real provider and troubleshooting are under [Email](#email).

## Layout

Five projects under `src/` and one test project per layer under `tests/`, laid out as described in
[services/README.md](../../services/README.md). Build settings, package versions,
the SDK pin and the analyzer rules are shared with billing from `services/`. The Kafka consumer, outbox
relay, migrator, health, telemetry and JWT code comes from `services/building-blocks`.

| Project | Holds |
|---|---|
| `Campaigns.Domain` | campaigns, audience filters, deliveries and their events, unsubscribes; no references |
| `Campaigns.Contracts` | the HTTP DTOs and the published `petportal.campaign.*` events (`CampaignMessageData`, `CampaignSentData`, `CampaignEvents`); no references |
| `Campaigns.Application` | use cases by feature (campaigns, deliveries, tracking, mail, seeding), repository and query interfaces, the consumed appointment, invoice and notification events |
| `Campaigns.Infrastructure` | EF Core (`Persistence/`), the messaging topology (`Messaging/`), the api directory client and service tokens, MailKit, hosted workers, health checks |
| `Campaigns.Api` | minimal API endpoints, JWT auth, ProblemDetails mapping, OpenTelemetry setup, `Program.cs` |

`Campaigns.ArchitectureTests` (the shared rules of `PetPortal.BuildingBlocks.Testing`) fails when a project references a layer the rule does not allow, a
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
  in-app reads and unsubscribes with times backdated to the planned send (`Campaigns.Application/Seeding`).
  `make seed-campaigns` runs it in the running container; more in `services/campaigns/README.md#email`.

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
| `POST /v1/campaigns/{id}/audience-preview` | `{ count, sample: [{ displayName, email }] }` (first five) |
| `POST /v1/audience-preview` | `{ clinicId?, audience }` → the same for an unsaved campaign; admin any clinic (`clinicId` required), manager their own |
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
`services/portal/test/integration/campaigns.test.ts`. `coverage.sh` fails below `MIN_LINE_COVERAGE`
(default 90). Only `Campaigns.Api.IntegrationTests` needs Docker.

`openapi.json` is written by `dotnet build` of `Campaigns.Api`; an integration test fails when it
differs from the document the service serves. `make contract` from the repo root builds it with the
other four documents and regenerates the web client.

New migrations: `./add-migration.sh <Name>`.

## Why it is built this way

### Campaigns and mail as a separate .NET service with Mailpit

- **Own service.** `services/campaigns` is a .NET 10 ASP.NET Core minimal API laid out like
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
[services/campaigns/README.md#email](#email).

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

![A campaign email caught by Mailpit](../../docs/images/mailpit.png)

How the app sends email, where it ends up, and how to send for real.

### What sends email

Only the campaigns service (`services/campaigns`) sends email. It hands every message to an SMTP
server with MailKit and does nothing else with mail: it has no mailbox, never reads mail back and
does not know which server is on the other end. The web app has no mail page.

| Email | When | Tracking |
|---|---|---|
| Campaign email | a clinic manager or an admin sends a campaign with the email channel on, now or on a schedule; a test send goes to the sender only, marked `[Test]` | open pixel, every link through the click redirect, unsubscribe link and `List-Unsubscribe` header |
| Appointment confirmed | the api emits `petportal.appointment.confirmed.v1` | none |
| Appointment reminder | the api emits `petportal.appointment.reminder.v1` | none |
| Invoice issued | billing emits `petportal.invoice.issued.v1` | none |

Every email has an HTML and a plain-text part. The sender is `"<Clinic name>" <MAIL_FROM_ADDRESS>`;
mail without a clinic (an invoice whose owner has no clinic name on record) uses `MAIL_FROM_NAME`,
or "Pet Portal" when that is empty. Owners who unsubscribed from a clinic get no campaign email
from it (the in-app message still arrives); transactional email ignores unsubscribes and is
skipped for users without an email address. With `DEMO=1` every footer says "This is a demo; no
real email was sent".

### Mailpit catches everything

In every environment this repository runs, the SMTP server is
[Mailpit](https://mailpit.axllent.org/) (`axllent/mailpit`), a ready-made mail catcher in a
container. It accepts every message, delivers none, and shows them in its own web UI: the rendered
HTML, the text part, headers, and checks of the links and the HTML. It is the operator's mail client;
visitors and app users never reach it.

| Environment | SMTP for campaigns | Mailpit UI |
|---|---|---|
| `make up` (dev) | `mailpit:1025` | http://127.0.0.1:7420 (`BIND_ADDR`:`MAILPIT_PORT`); `make mail` prints it |
| `make serve` (self-hosted) | `mailpit:1025` unless `SMTP_HOST` says otherwise | `BIND_ADDR`:`MAILPIT_PORT`, with a login from `MAILPIT_UI_AUTH` |
| Integration tests | a Mailpit container started by Testcontainers | none; the tests read Mailpit's HTTP API |
| `make test-e2e-platform` | `mailpit-e2e:1025` | not published; the runner reads `http://mailpit-e2e:8025` (`MAILPIT_URL`) |
| `make test-e2e` | no campaigns service; the campaign pages are mocked | none |
| Kubernetes | the `mailpit` Service, port 1025 | `kubectl -n petportal port-forward svc/mailpit 8025:8025`, then http://localhost:8025; with the `mailpit-ui` component http://localhost:8025/mailpit/ and the Ingress path `/mailpit` (on kind: http://petportal.localtest.me:18080/mailpit/) |
| Podman pod | `127.0.0.1:1025` inside the pod | http://127.0.0.1:8025 |

Compose binds Mailpit's UI and SMTP port to `BIND_ADDR`, 127.0.0.1 by default, so only the host
reaches them. SMTP on `MAILPIT_SMTP_PORT` (7421) is there for trying a mail client against it; the
campaigns service uses the compose network.

### Login

Mailpit holds every email the app sent, with names, addresses and tracking links. Set
`MAILPIT_UI_AUTH` in the root `.env` to put HTTP basic auth on its UI and API:

```sh
MAILPIT_UI_AUTH=operator:a-long-random-password
```

The value is Mailpit's `MP_UI_AUTH`: `user:password`, several pairs separated by spaces, so a
password cannot contain a space. Keep to letters, digits and `-_.` because Make and compose both
read `.env` (`$` and `#` are taken). Empty means no login, which is fine on 127.0.0.1 and nowhere
else: **set it whenever `BIND_ADDR` is not 127.0.0.1**, for example for `make serve` on a tailnet.
The health endpoints (`/livez`, `/readyz`) stay open. On Kubernetes the `mailpit-ui` component
reads the same value from the Secret `mailpit-ui` (see `deploy/README.md`).

### Retention and cleaning up

Mailpit keeps the newest 5000 messages (`MP_MAX_MESSAGES`) and drops older ones. Its storage is
inside the container, so recreating the container empties it.

| Command | Does |
|---|---|
| `make mail` | prints the Mailpit UI address and whether it asks for a login |
| `make mail-clear` | deletes every message (`DELETE /api/v1/messages`, with `MAILPIT_UI_AUTH` when set); does nothing when Mailpit is not running |
| `make demo-reset` | runs `make mail-clear` before it rebuilds the demo sandboxes |

### Settings

Compose reads these from the root `.env` and passes them to the campaigns service as `Mail__*`.
Unset or empty means the default, which is Mailpit.

| Variable | Service setting | Default | Meaning |
|---|---|---|---|
| `SMTP_HOST` | `Mail:SmtpHost` | `mailpit` | SMTP server host name |
| `SMTP_PORT` | `Mail:SmtpPort` | `1025` | its port, 1 to 65535 |
| `SMTP_SECURITY` | `Mail:SmtpSecurity` | `None` | `None` (plain, for Mailpit), `StartTls` (upgrade after connecting, usually port 587), `SslOnConnect` (TLS from the start, usually port 465) or `Auto` (MailKit decides from the port); case does not matter |
| `SMTP_USERNAME` | `Mail:SmtpUsername` | empty | SMTP login; the service logs in only when this is set |
| `SMTP_PASSWORD` | `Mail:SmtpPassword` | empty | password for that login; required with a username and refused without one |
| `MAIL_FROM_ADDRESS` | `Mail:FromAddress` | `no-reply@petportal.local` | sender address, a plain address without a name |
| `MAIL_FROM_NAME` | `Mail:FromName` | empty | sender name for mail without a clinic; empty means "Pet Portal" |
| `MAILPIT_UI_AUTH` | Mailpit's `MP_UI_AUTH` | empty | login for the Mailpit UI and API |
| `MAILPIT_PORT`, `MAILPIT_SMTP_PORT` | | `7420`, `7421` | host ports of the Mailpit UI and SMTP |
| `PUBLIC_BASE_URL` | `Campaigns:PublicBaseUrl` | `http://localhost:${WEB_PORT}` (7400); `http://localhost:${WEB_DEV_PORT}` (7401) when `make up` started campaigns | base of every link in an email (below) |

`Mail__TimeoutSeconds` (10) is the SMTP timeout; compose does not map it.

The service checks the settings when it starts and refuses to start with a message that names the
variable to fix: an empty host, a port outside 1 to 65535, an unknown `SMTP_SECURITY`, a username
without a password or a password without a username, or a sender that is not a plain address.
Look at the campaigns log (`docker compose logs campaigns`) when it keeps restarting.

On Kubernetes the host, port, security and sender are in `deploy/k8s/base/campaigns.env`
(`Mail__SmtpHost=mailpit`, ...), and `SMTP_USERNAME` and `SMTP_PASSWORD` are keys of the Secret
`petportal-secrets` (empty in `secrets.env.example`). The podman pod sets them in
`deploy/podman/petportal.yaml`.

### Sending real email

Switching to a real provider changes configuration only; no code and no image changes.

1. Pick a provider with an SMTP endpoint and verify a sending domain there (below).
2. Create SMTP credentials at the provider.
3. Set the variables in the root `.env` (Kubernetes: merge them into `campaigns-config` and put the
   login into the Secret; `deploy/README.md` has the snippet).
4. Set `PUBLIC_BASE_URL` to the address people open the app at, so the links in the email work.
5. Run `make serve` (or `make up`) again. Compose recreates campaigns with the new environment;
   Mailpit keeps running and simply receives nothing.
6. Send a campaign test (`Send test` in the editor) to yourself and check it arrives, then check its
   headers for `spf=pass` and `dkim=pass`.

### Example: a provider on port 587 with STARTTLS

Postmark, Mailgun, Brevo, SendGrid and most others work the same way. Postmark uses the server
token as both the username and the password:

```sh
SMTP_HOST=smtp.postmarkapp.com
SMTP_PORT=587
SMTP_SECURITY=StartTls
SMTP_USERNAME=<server API token>
SMTP_PASSWORD=<server API token>
MAIL_FROM_ADDRESS=no-reply@clinic.example
MAIL_FROM_NAME=Pet Portal
```

For the others only the host and the login change: Mailgun `smtp.mailgun.org` with the domain's
SMTP login and password, Brevo `smtp-relay.brevo.com` with the account's SMTP login and an SMTP
key, SendGrid `smtp.sendgrid.net` with the user name `apikey` and an API key as the password.

### Example: Amazon SES

```sh
SMTP_HOST=email-smtp.eu-central-1.amazonaws.com
SMTP_PORT=587
SMTP_SECURITY=StartTls
SMTP_USERNAME=<SMTP user name>
SMTP_PASSWORD=<SMTP password>
MAIL_FROM_ADDRESS=no-reply@clinic.example
MAIL_FROM_NAME=Pet Portal
```

Use the endpoint of the region where the domain is verified. The SMTP user name and password are
made under SES → SMTP settings; they are not the IAM access key and secret. A new SES account is
in the sandbox and only delivers to verified addresses until production access is granted. Port
465 with `SMTP_SECURITY=SslOnConnect` works too.

### What else a real sender needs

- **A verified sending domain** at the provider, and a `MAIL_FROM_ADDRESS` on it. The default
  `no-reply@petportal.local` is not a real domain and will be refused or land in spam.
- **SPF**: the provider's include in the domain's SPF record.
- **DKIM**: the provider's DKIM records in DNS, so the messages are signed for the domain.
- **DMARC**: a `_dmarc` record, at least `p=none` with a report address to start with.
- **A real From address** that can receive replies or says clearly that it cannot.
- **Bounces and complaints are out of scope.** The service records a recipient the server refuses
  at send time as a failed delivery and nothing more; bounces, complaints and suppression lists stay
  with the provider. Use its dashboard or its suppression list.
- Turn demo mode off for real users, or the footer says no real email was sent.

### Going back to Mailpit

Empty or remove the `SMTP_*` and `MAIL_FROM_*` lines in `.env` and run `make serve` (or `make up`)
again. On Kubernetes, remove the merge from the overlay and empty the two Secret keys.

### Tracking

Campaign email is tracked by a random 32-character token per delivery; transactional email is not
tracked.

| What | How |
|---|---|
| Open | a 1×1 GIF at `/api/campaigns/t/o/<token>.gif`, `no-store`; opens count once per delivery in the stats |
| Click | every link in the email goes through `/api/campaigns/t/c/<token>?u=<link>`, which records the click and redirects (302) to the link; only links that are in that campaign's email are followed, anything else goes to the app home |
| Unsubscribe | `/api/campaigns/t/u/<token>` shows a confirmation page, a `POST` unsubscribes the owner from that clinic's campaign email; the `List-Unsubscribe` header points at the same page |

All three are built on `PUBLIC_BASE_URL`, and so is the call to action. **It must be the address
people open the app at**, or the pixel, the links and the unsubscribe page point at a host the
reader cannot reach. The default `http://localhost:${WEB_PORT}` only works on the host itself.

Opens are an estimate. Mail clients that preload images (Apple Mail Privacy Protection, Gmail's
image proxy) count as opens without anyone reading, and clients that block images never count.
Opening a campaign email in Mailpit loads the pixel too, so an operator reading it counts as an
open. Clicks are more reliable, though link scanners at some companies click every link.

### The demo

Demo visitors see campaign messages in the app: the bell shows them and a click opens their link.
The emails, campaign and transactional, go to Mailpit, where only the operator sees them; no email
leaves the machine and every footer says it is a demo. `make demo-reset` empties Mailpit
(`make mail-clear`) before it rebuilds the sandboxes. Leave `SMTP_HOST` at Mailpit with `DEMO=1`:
the sandbox owners' addresses are made up.

### Seeded campaigns

After `make reset` the campaigns database is empty. `make seed-campaigns` fills it from
`services/campaigns/demo-campaigns.json`, which `make seedgen` writes next to the api seed: it pipes
the file into `dotnet Campaigns.Api.dll --seed-demo` inside the running campaigns container, which
holds the dispatcher's advisory lock while it works. `make up` and `make serve` (and so
`make demo-reset`) run it at the end; it retries for about three minutes while the campaigns service
or the api is still starting. A clinic that already has a campaign is skipped, so running it again
changes nothing.

| Clinic | Campaigns |
|---|---|
| each showcase clinic | one sent 9 to 12 days before the seed (all owners, or dogs and cats), one scheduled 3 to 6 days ahead (vaccination due), one draft (no visit for 12 months) |
| each sandbox | "Senior pet check-ups", sent 8 days before the seed to every owner |

A sent campaign goes through the real path with the clock set back: the audience comes from the
api's internal endpoint, every email goes to the SMTP server (Mailpit) now, and the deliveries,
the `campaign.message` and `campaign.sent` events and the stats carry the old send time. Opens,
clicks and in-app reads are recorded for a fixed share of the recipients in user-id order (showcase:
50% of the emails opened, 18% clicked, 60% of the in-app messages read, 20% clicked, one
unsubscribe; sandboxes: 60%, 20%, 60%, 20%, none), spread over the six days after the send, so
the counts are the same after every reset. The in-app messages are older than the api's
seven-day notification window, so they do not show in the bell.

The transactional email comes from the replayed seed events: confirmations for the confirmed
appointments booked in the last seven days, reminders for the seeded and the job's reminder
notifications, and the invoices billing issues for the visits of the last week (older events send
nothing, see `TransactionalFreshnessDays`).

### Troubleshooting

| Symptom | Check |
|---|---|
| Nothing arrives in Mailpit or at the provider | Is campaigns running (`docker compose ps campaigns`)? Its log (`docker compose logs campaigns`) shows "Campaign dispatch failed, retrying on the next run" when the SMTP server cannot be reached or refuses the login; transactional mail shows "Processing message ... failed, retrying". Check that `SMTP_HOST` resolves and `SMTP_PORT` is open from the campaigns container, that `SMTP_SECURITY` matches the port, and the credentials. Deliveries stay pending and go out on the next run once it works. |
| Campaigns does not start | The log names the setting that is wrong (see Settings). |
| A campaign shows failed deliveries | The server refused those recipients (or they have no email address); the error is on the delivery. |
| Links in the email point at `localhost` | Set `PUBLIC_BASE_URL` to the public address and restart campaigns; email already sent keeps its links. |
| The Mailpit UI asks for a login, or `make mail-clear` gets 401 | `MAILPIT_UI_AUTH` is set; use those credentials. `make mail-clear` reads it from `.env`. |
| The Mailpit UI is not reachable from another machine | It binds to `BIND_ADDR` (127.0.0.1); set `BIND_ADDR` and `MAILPIT_UI_AUTH`, or use an SSH tunnel. |
| Open counts look too high | Image preloading by mail clients and the Mailpit UI (see Tracking). |
