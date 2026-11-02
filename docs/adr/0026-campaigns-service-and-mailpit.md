# 0026. Campaigns and mail as a separate .NET service with Mailpit

Date: 2026-11-02

## Status

Accepted.

## Context

Admins and clinic managers want to reach a chosen group of pet owners in the app and by email,
now or on a schedule, and see who received, opened and clicked. A few transactional emails
(appointment confirmed, reminder, invoice issued) should exist so every user has mail. This is a
portfolio and demo deployment: no email may ever leave the machine, and visitors of the public
demo must be able to read the mail their sandbox users receive without access to anyone else's.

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
- **Per-user mailbox through the service.** `GET /v1/mailbox` looks up the caller's email from
  the api, searches Mailpit by recipient and keeps only messages whose `To` contains exactly that
  address; `GET /v1/mailbox/{id}` answers 404 unless the message is in that list, then marks it
  read. The browser never talks to Mailpit, so a visitor sees their own mail and nothing else.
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
  for the next run and the mailbox answers 502.
- Campaign emails reach owners only in Mailpit. Moving to a real mail provider means replacing
  `MailKitSender` and the mailbox reader, and adding SPF, DKIM and bounce handling.
- Mailpit keeps at most 5000 messages (`MP_MAX_MESSAGES`); older ones drop out of every mailbox.
