# Contracts between the services

Five services share data only through Kafka events and HTTP APIs:

| Service | Language | Owns |
|---|---|---|
| `api` (`services/portal/`) | Node 24, Fastify | clinics, users, pets, appointments, records, messages, medications, knowledge, notifications |
| `billing` (`services/billing/`) | .NET 10, ASP.NET Core | price lists, invoices, payments |
| `insights` (`services/insights/`) | Python 3.12, FastAPI | no-show risk, weight trends, demand forecasts, records import |
| `documents` (`services/documents/`) | Python 3.12, FastAPI | uploaded files and scans, letterheads, PDF templates, PDF invoices and visit reports |
| `campaigns` (`services/campaigns/`) | .NET 10, ASP.NET Core | campaigns, deliveries, delivery events (opens, clicks), unsubscribes; sends all email over SMTP (to Mailpit in every stack here) |

No service reads another service's database.

## Kafka

Broker: `kafka:9092` inside compose (`localhost:7411`, `KAFKA_PORT`, from the host). Every message value is a
CloudEvents 1.0 structured JSON envelope (`events/envelope.schema.json`); the `data` member
matches the schema for its `type`. The message key is the `subject`.

| Topic | Producer | Consumers | Types | Subject (key) |
|---|---|---|---|---|
| `petportal.appointments` | api | billing, insights, documents, campaigns | `petportal.appointment.{requested,confirmed,completed,cancelled,no_show}.v1` | appointmentId |
| `petportal.records` | api | billing, insights | `petportal.record.created.v1`, `petportal.record.deleted.v1` (the author deleted it within 24 hours) | petId |
| `petportal.pets` | api | documents | `petportal.pet.{created,updated}.v1` | petId |
| `petportal.messages` | api | none | `petportal.message.sent.v1` (ids and length, never the text) | conversationId |
| `petportal.billing` | billing | api, campaigns | `petportal.invoice.{issued,paid,void}.v1` | invoiceId |
| `petportal.insights` | insights | api | `petportal.insight.weight_anomaly.v1`, `petportal.insight.no_show_risk.v1` | petId / appointmentId |
| `petportal.notifications` | api | campaigns | `petportal.notification.read.v1` (a `campaign.message` notification was read), `petportal.appointment.reminder.v1` (an appointment reminder went out) | notificationId / appointmentId |
| `petportal.campaigns` | campaigns | api | `petportal.campaign.message.v1` (one in-app message), `petportal.campaign.sent.v1` | deliveryId / campaignId |

Data schemas: `events/appointment.v1.schema.json` (every appointment type, `data.status`
equals the type's status), `events/record.created.v1.schema.json`, `events/record.deleted.v1.schema.json`,
`events/invoice.v1.schema.json`, `events/pet.v1.schema.json` (both pet types),
`events/message.sent.v1.schema.json`,
`events/insight.weight_anomaly.v1.schema.json`,
`events/insight.no_show_risk.v1.schema.json`, `events/notification.read.v1.schema.json`,
`events/appointment.reminder.v1.schema.json`, `events/campaign.message.v1.schema.json`,
`events/campaign.sent.v1.schema.json`. Examples that must validate live in
`events/examples/`.

Rules for every consumer:

- At-least-once delivery. Consumers are idempotent on the envelope `id` (a processed-events
  table written in the same transaction as the effect).
- Events can arrive out of order across topics (a visit record can arrive before the
  appointment's `completed` event). Consumers handle both orders.
- `time` is when the fact happened, not when it was published. Seeding publishes a year of
  history, so consumers must not assume `time` is recent.
- Unknown `type` values on a known topic are skipped, not failed.
- Consumer group ids: `billing`, `insights`, `api`, `documents`, `campaigns`.

Producers publish through a transactional outbox: the event row is written in the same
database transaction as the change, and a relay publishes it.

## HTTP

The browser reaches the services through the same origin:

| Path prefix | Service | Internal address |
|---|---|---|
| `/api/v1/` | api | `http://api:3000` |
| `/api/billing/` | billing | `http://billing:8080` |
| `/api/insights/` | insights | `http://insights:8000` |
| `/api/documents/` | documents | `http://documents:8000` |
| `/api/campaigns/` | campaigns | `http://campaigns:8080` |

Billing, insights, documents and campaigns authenticate the same bearer token the api issues: HS256 JWT signed with
`JWT_SECRET`, claims `sub` (user id), `role` (`owner` | `vet` | `admin`), optional
`clinicId` (uuid, present for owners and vets), `iat`, `exp`. Owners see only their own data
(`ownerUserId == sub`), vets only their clinic's (`clinicId`), admins everything.
Each service serves `GET /health` (no auth) and an OpenAPI document.

The api calls billing and insights server-to-server with a service token: a JWT with `role`
`service`, `sub` `00000000-0000-4000-8000-00000000a001` (every `sub` is a uuid), no `clinicId`,
signed with the same secret. A service token may read every clinic and change nothing.
The documents service uses the same kind of token with `sub`
`00000000-0000-4000-8000-00000000a002` to read invoices from billing and visit data from the
api's `GET /api/v1/internal/appointments/{id}/report-data`, which accepts nothing but a service token.

The campaigns service uses a service token with `sub` `00000000-0000-4000-8000-00000000a003` for
the api's `POST /api/v1/internal/campaign-audience` (the owners a filter selects, with the clinic
name) and `GET /api/v1/internal/users/{id}/contact` (email, name, role, clinic and manager flag of
one user). Both accept nothing but a service token.
