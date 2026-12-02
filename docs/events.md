# Notifications, real-time and events

## Notifications, Real-time and Events

### 12.1 Scope
An inbox per user with real-time delivery, plus live updates of messaging conversations.

### 12.2 Transport
Socket.IO 4, attached to Fastify's HTTP server in `common/realtime/socket.plugin.ts`. The handshake verifies the access token and the account; each connection joins the room `user:{userId}`.

- One namespace (`/`). One room per user. Nothing else joins rooms.
- **Push-only.** The server emits; the client never emits. Every write goes through REST. On every `connect` the client refetches the list and unread count, which covers anything missed while disconnected.
- Token expiry: the client's `auth` is a function returning the current access token; on an unauthorized `connect_error` the client refreshes through REST and reconnects.
- Fan-out across API instances goes through the Socket.IO Postgres adapter (`socket_io_attachments`). The production server enables it; tests run without it.

### 12.3 Publisher
`common/realtime/publisher.ts` declares `NotificationPublisher` with `publish(userId, event, payload)` and `disconnect(userId)`; `NoopPublisher` is used by the jobs CLI and unit tests, `SocketIoPublisher` emits to `user:{userId}`.

### 12.4 Kinds and triggers

| kind | recipient | trigger | dedupe_key |
|---|---|---|---|
| `appointment.requested` | assigned vet | owner books | — |
| `appointment.confirmed` | pet's owner (and the assigned vet when another vet booked) | staff confirm or book | — |
| `appointment.cancelled` | the other party | owner cancels → vet; staff cancel, vet or clinic deactivated → owner | — |
| `appointment.completed` | pet's owner | vet completes | — |
| `appointment.reminder` | pet's owner | job: confirmed appointment starts within `APPOINTMENT_REMINDER_HOURS` (24) | `appointment.reminder:{appointmentId}` |
| `vaccination.due` | pet's owner | job: vaccination `nextDueAt` within `VACCINATION_REMINDER_DAYS` (10) | `vaccination.due:{recordId}` |
| `record.created` | pet's owner | a vet adds a record | — |
| `message.received` | assigned vet or the owner | a message from the other side | — |
| `invoice.issued` | invoice's owner | billing event | `event:{eventId}` |
| `insight.weight_anomaly` | pet's owner | insights event | `event:{eventId}` |
| `insight.no_show_risk` | assigned vet | insights event | `event:{eventId}` |
| `campaign.message` | the delivery's user | campaigns event | `event:{eventId}` |

`data` holds ids (and, for campaign messages, title, body and link). The frontend maps kind and ids to a route (`realtime/notificationLink.ts`); the backend knows nothing about UI routes.

### 12.5 Service
`NotificationsService.notify(...)` inserts (a dedupe conflict returns silently), then publishes `notification:new` and `notification:unread-count`. A failure inside `notify` is logged and swallowed; it never fails the request. `list`, `unreadCount`, `markRead` and `markAllRead` serve the REST endpoints; `endSessions` disconnects deactivated users' sockets.

### 12.6 Jobs
`jobs/scheduler.ts` registers `node-cron` schedules when `JOBS_ENABLED=true` (the test runners and e2e APIs set it to false and seed their reminders directly).

| job | schedule | logic |
|---|---|---|
| `vaccination-reminders` | hourly | vaccinations due within the window, pet not archived, owner active → `vaccination.due` |
| `appointment-reminders` | every 15 min | confirmed appointments starting within the window → `appointment.reminder` |
| `event-retention` | daily 03:30 | deletes published outbox rows and consumed-event ids older than 7 days |
| `rate-limit-retention` | every 10 min | deletes expired rate-limit hits |

Each job runs on demand through `jobs/run.ts`: `make job-vaccination-reminders`, `make job-appointment-reminders`. Jobs are system-level and cross clinics; the repository methods they use are the only unscoped ones and are named with the suffix `AllClinics` (`findVaccinationsDueAllClinics`, `findConfirmedStartingAllClinics`)..

### 12.7 Frontend
- `realtime/socket.ts`: a `socket.io-client` singleton with `autoConnect: false` and an `auth` callback returning the current token; connected after login, disconnected on logout.
- `realtime/useNotifications.ts`: TanStack Query for the list and the unread count; socket listeners update the cache; `connect` invalidates both. Mark-read mutations call REST.
- `components/layout/AppShell/NotificationBell/`: MUI `IconButton` + `Badge` (hidden at 0) opening a `Menu` with `NotificationList/` → `NotificationItem/`. Clicking an item marks it read and navigates to `notificationLink(...)`; a campaign message records the click with the campaigns service first.
- `data-testid`: `notification-bell`, `notification-badge`, `notification-menu`, `notification-item`, `notification-mark-all-read`.

### 12.8 Proxying
The gateway (`services/gateway/gateway.conf`) routes `/api/billing/`, `/api/campaigns/`, `/api/insights/` and `/api/documents/` to their services, `/api/` to the API, `/socket.io/` to the API with WebSocket upgrade, and everything else to the web container. The Vite dev server proxies `/api` and `/socket.io` to the dev gateway. The browser talks to one origin, so CORS is never configured.

### 12.9 Tests
- Unit: `NotificationsService` with an in-memory repository and `FakePublisher` (dedupe, recipient checks, unread count); each emitting service asserts recipient and kind.
- Integration: `test/integration/messaging/sockets.test.ts` connects `socket.io-client` with a vet token, books as an owner and asserts `notification:new` arrives; a bad token is refused. `realtime-fanout.test.ts` covers delivery across two API instances.
- E2E (`tests/notifications/`): two browser contexts; the owner books and the vet's badge updates without a reload.

### 12.10 Events and services
- **Outbox.** Postgres triggers on appointments, records, pets, messages and notifications write CloudEvents 1.0 envelopes to `outbox_events` in the same transaction as the change, with the trace context. The relay (`OUTBOX_POLL_MS`, `OUTBOX_BATCH_SIZE`) publishes them to Kafka topics `petportal.appointments`, `petportal.records`, `petportal.pets`, `petportal.messages` and `petportal.notifications`, retrying and dead-lettering failed rows.
- **Consumer.** The API (group `api`) consumes `petportal.billing`, `petportal.insights` and `petportal.campaigns` and turns them into notifications, idempotently through `consumed_events`.
- **Contracts.** Every event type has a JSON Schema in `contracts/events/`, validated by the tests of every language.
- **billing** builds invoices from completed visits and their records, keeps price lists per clinic, simulates payments and publishes `invoice.*` events.
- **insights** projects appointments and records into its own database and serves no-show risk, weight trends, demand forecasts, no-show statistics, retention and weekly anomalies; it imports records from an uploaded PDF with the local model and publishes insight events.
- **documents** owns pet and visit files (images, PDFs, DICOM with previews), clinic letterheads and templates, and renders PDF invoices and visit reports with Jinja and WeasyPrint.
- **campaigns** sends in-app messages and email to an audience of owners now or on a schedule, tracks deliveries, opens, clicks and unsubscribes, and sends transactional emails over SMTP. Every stack uses Mailpit as the SMTP server (`docs/email.md`).
- Every service validates the API-issued JWT (HS256) and has its own Postgres database; none reads another service's database.
