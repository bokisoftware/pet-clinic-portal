# Email

![A campaign email caught by Mailpit](images/mailpit.png)

How the app sends email, where it ends up, and how to send for real. The design is in
[ADR 0026](adr/0026-campaigns-service-and-mailpit.md); the campaigns feature as a whole is in
[plans/campaigns.md](plans/campaigns.md).

## What sends email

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

## Mailpit catches everything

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

## Settings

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

## Sending real email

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

## Tracking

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

## The demo

Demo visitors see campaign messages in the app: the bell shows them and a click opens their link.
The emails, campaign and transactional, go to Mailpit, where only the operator sees them; no email
leaves the machine and every footer says it is a demo. `make demo-reset` empties Mailpit
(`make mail-clear`) before it rebuilds the sandboxes. Leave `SMTP_HOST` at Mailpit with `DEMO=1`:
the sandbox owners' addresses are made up.

## Seeded campaigns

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

## Troubleshooting

| Symptom | Check |
|---|---|
| Nothing arrives in Mailpit or at the provider | Is campaigns running (`docker compose ps campaigns`)? Its log (`docker compose logs campaigns`) shows "Campaign dispatch failed, retrying on the next run" when the SMTP server cannot be reached or refuses the login; transactional mail shows "Processing message ... failed, retrying". Check that `SMTP_HOST` resolves and `SMTP_PORT` is open from the campaigns container, that `SMTP_SECURITY` matches the port, and the credentials. Deliveries stay pending and go out on the next run once it works. |
| Campaigns does not start | The log names the setting that is wrong (see Settings). |
| A campaign shows failed deliveries | The server refused those recipients (or they have no email address); the error is on the delivery. |
| Links in the email point at `localhost` | Set `PUBLIC_BASE_URL` to the public address and restart campaigns; email already sent keeps its links. |
| The Mailpit UI asks for a login, or `make mail-clear` gets 401 | `MAILPIT_UI_AUTH` is set; use those credentials. `make mail-clear` reads it from `.env`. |
| The Mailpit UI is not reachable from another machine | It binds to `BIND_ADDR` (127.0.0.1); set `BIND_ADDR` and `MAILPIT_UI_AUTH`, or use an SSH tunnel. |
| Open counts look too high | Image preloading by mail clients and the Mailpit UI (see Tracking). |
