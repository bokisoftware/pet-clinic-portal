# 0026. Campaigns and mail as a separate .NET service with Mailpit

Date: 2026-11-02

## Status

Accepted. Changed on 2026-11-03: the in-app mailbox is removed, Mailpit is the operator's mail UI
and the SMTP server is chosen by configuration (see Changed below).

## Context

Admins and clinic managers want to reach a chosen group of pet owners in the app and by email,
now or on a schedule, and see who received, opened and clicked. A few transactional emails
(appointment confirmed, reminder, invoice issued) should exist so every user has mail. This is a
portfolio and demo deployment: no email may ever leave the machine, and visitors of the public
demo must be able to read the mail their sandbox users receive without access to anyone else's.
(The last requirement was dropped on 2026-11-03; see Changed.)

## Decision

- **Own service.** `services/campaigns` is a .NET 10 ASP.NET Core minimal API laid out like
  billing (ADR 0016): its own database `campaigns`, EF Core migrations, the api's JWT checked with
  the shared secret, a transactional outbox relayed to Kafka with the trace context, OpenTelemetry
  (ADR 0025), health endpoints and an OpenAPI document. Campaign data (campaigns, deliveries,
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
- **Per-user mailbox through the service** (removed on 2026-11-03). `GET /v1/mailbox` looked up
  the caller's email from the api, searched Mailpit by recipient and kept only messages whose `To`
  held exactly that address; the web app showed them at `/mail`.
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

## Consequences

- One more container and database in every stack (compose dev, serve and the platform e2e
  profile, Kubernetes, the podman pod) and one more CI job with the same 90% line minimum.
- Mail delivery depends on the api for every recipient lookup; when the api is down, sends wait
  for the next run.
- Campaign emails reach owners only in Mailpit. Moving to a real mail provider is configuration
  (see Changed), plus SPF and DKIM for the sender domain at the provider; bounces stay with
  the provider.
- Mailpit keeps at most 5000 messages (`MP_MAX_MESSAGES`).

## Changed (2026-11-03): no mailbox in the app, Mailpit for the operator, SMTP by configuration

The owner did not want an email system inside the app. What they wanted was a ready-made, Docker
based mail catcher with its own UI, catching every email in the test stacks and in the self-hosted
deployment, so that sending through a real provider is only a matter of configuration. The in-app
Mail app (`/mail`, `/mail/login`, the Mail items, the demo banner button and the owner tour step)
and the service's `/v1/mailbox` endpoints, `MailboxService`, `IMailbox` and the Mailpit API reader
are removed.

- **The service only speaks SMTP.** It no longer knows Mailpit exists. `Mail:SmtpHost`,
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
[docs/email.md](../email.md).
