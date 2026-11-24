# Billing service

.NET 10 service that owns price lists, invoices and payments for Pet Portal. It builds
invoices from the api's Kafka events, publishes its own invoice events through an outbox, and
serves an HTTP API under `/api/billing`. It has its own Postgres database (`billing`) and
reads no other service's data.

## Layout

Five projects under `src/` and one test project per layer under `tests/`, laid out as described in
[docs/services-structure.md](../../docs/services-structure.md). Build settings, package versions,
the SDK pin and the analyzer rules are shared with campaigns from `services/`. The Kafka consumer, outbox
relay, migrator, health, telemetry and JWT code comes from `services/building-blocks`.

| Project | Holds |
|---|---|
| `Billing.Domain` | invoices, payments, price lists, billable records, clinic value objects; no references |
| `Billing.Contracts` | the HTTP DTOs and the published `petportal.invoice.*` events (`InvoiceEventData`, `InvoiceEvents`); no references |
| `Billing.Application` | use cases by feature (invoices, price lists, billable records, appointments, scheduling, summaries), repository interfaces, the consumed appointment and record events |
| `Billing.Infrastructure` | EF Core (`Persistence/`), the messaging topology (`Messaging/`), hosted workers, health checks |
| `Billing.Api` | MVC controllers, JWT auth, ProblemDetails mapping, OpenTelemetry setup, `Program.cs` |

`Billing.ArchitectureTests` (the shared rules of `PetPortal.BuildingBlocks.Testing`) fails when a project references a layer the rule does not allow, a
unit-test project references more than the project it tests, a file declares more than one
top-level type, or a source file has a comment.

## What it does

- Consumes `petportal.appointments` and `petportal.records` (consumer group `billing`,
  CloudEvents structured JSON). Each envelope id is stored in `processed_events` in the same
  transaction as its effect, so redelivery is harmless. Unknown types are skipped; messages that
  are not valid CloudEvents are logged and skipped.
- Keeps a projection of billable records per pet: a vaccination becomes a `VACCINE` line named
  after the vaccine, a medication record a `MEDICATION` line, a lab record a `LAB` line named after
  the test, an imaging record an `IMAGING` line named after the region, a procedure record a
  `PROCEDURE` line, a visit one `MEDICATION` line per medication. Other kinds (weights, notes) are
  ignored.
- Calendar days are days in the clinic's time zone (`clinicTimezone` from appointment events,
  stored with the clinic's price list; UTC until it is known). They decide which records belong
  to a visit, the invoice's service date and number year, and the months of the summary.
- `appointment.completed`: one draft invoice per appointment with a `CONSULT` line plus the
  pet's billable records from the same day. Records that arrive later are appended while the
  invoice is a draft. A record that arrives after that day's invoice was issued or paid goes on a
  follow-up draft for the same appointment (`followUpOfInvoiceId`, next number in the clinic's
  series). Records for a day whose invoice was voided, or that has no invoice yet, wait in the
  projection. A record is billed on one invoice only.
- `appointment.no_show`: an issued invoice with a `NO_SHOW` line.
- Other appointment statuses create no invoice.
- The first appointment event of a clinic creates its price list: `CONSULT` 4500,
  `VACCINE` 3500, `MEDICATION` 1500, `NO_SHOW` 2500, `LAB` 4000, `IMAGING` 9000, `PROCEDURE` 12000 cents, `USD` for `America/*` timezones and
  `EUR` otherwise. A price list a vet saved before any event starts in `EUR`; the next
  appointment event corrects the currency from the time zone as long as the clinic has no
  invoices. Codes missing from an edited price list fall back to these prices.
- Invoice numbers are `PREFIX-YYYY-NNNNNN`: a clinic prefix, the year of the appointment and a
  per-clinic, per-year sequence. The prefix is the initials of up to three words of the
  clinic name, skipping `the`, `and`, `of`, `animal`, `veterinary`, `clinic`, `hospital`,
  `vets`, `vet`, `practice` (`North Paws Veterinary Clinic` → `NP`); when only one such word
  is left, its first two letters (`Prairie Animal Clinic` → `PR`). Events without
  `clinicName` (older messages) use the name stored for the clinic, or else two letters from a
  hash of the clinic id.
- The clinic name from appointment events is stored on the price list and on each invoice;
  invoice and price list responses include `clinicName` (null when never received).
- A scheduler issues a draft once the appointment ended `AutoIssueAfterHours` ago and the draft
  has existed in billing for `AutoIssueGraceMinutes`, so records published on the other topic
  during a history replay still land on it. `issuedAt` is `endsAt + AutoIssueAfterHours` (for a
  follow-up, not before its record), so replayed history gets historical dates. Drafts that have
  no lines left are voided instead. With `AutoPayIssuedOlderThanDays` set, issued invoices older
  than that are marked paid with method `demo` and `paidAt = issuedAt + days`. With
  `DemoPlanPath` set, the demo plan (`demo-billing.json`, written by `tools/seedgen` and copied into
  the image at `/app/demo-billing.json`) lists appointments whose invoices are never paid this way,
  so the seeded owners always have an issued invoice to pay.
- The CloudEvents `time` of an invoice event is when billing processed it if the fact
  (`issuedAt`, `paidAt`, void time) is less than 7 days old, so owners are notified after a
  billing outage; older facts keep their own time, so a history replay does not notify anyone.
- Every issue, payment and void writes a `petportal.invoice.{issued,paid,void}.v1` event to
  `outbox_messages` in the same transaction. A relay publishes them to `petportal.billing`
  (key: invoice id, source `/petportal/billing`) and creates the topic if it is missing. Each
  relay batch runs in a transaction holding the Postgres advisory lock
  `hashtext('petportal.billing.outbox.relay')`, so with several billing instances only one
  publishes at a time and no row is sent twice by competing relays.
- A failed publish increments the row's `attempts`, stores `last_error` and makes the relay back
  off (1 s doubling to 30 s). After 6 attempts (`OutboxMessage.DeadAfterAttempts`) the row gets
  `dead_at` and the relay moves on to the rows behind it. Broker-side and connectivity errors
  (timeouts, all brokers down, leader not available and similar) are counted but never mark a row
  dead, so a Kafka outage cannot dead-letter events. Dead rows stay in `outbox_messages` for
  inspection; setting `dead_at` back to null gives a row one more try.
- An invoice holds at most 50 lines (`Invoice.MaxLines`). Adding one more over HTTP is a 409.
  Records that arrive for a full draft are not billed and wait in the projection.

## Run

```sh
docker build -t pet-portal-billing:dev -f billing/Dockerfile ..
docker run --rm --network pet-portal_default -p 8080:8080 \
  -e ConnectionStrings__Billing="Host=db;Database=billing;Username=pet_portal;Password=pet_portal" \
  -e Kafka__BootstrapServers=kafka:9092 \
  -e JWT_SECRET=... \
  pet-portal-billing:dev
```

The image listens on 8080 as a non-root user. Its `HEALTHCHECK` runs
`dotnet Billing.Api.dll --health`, which calls `GET /health` on the local port and exits 0 on
success (Kafka down is still healthy, the database is not). On start the service creates the
database if it is missing and applies the migrations, retrying until Postgres answers. The Kafka consumer and relay retry
with backoff until the broker is reachable; the HTTP API works meanwhile.

The image is built with `services/` as the context, so the shared build files are in it. The
`pet-portal_default` network is the compose stack's, where `db` and `kafka` resolve.

On the host, `JWT_SECRET=... dotnet run --project src/Billing.Api` starts the `http` launch profile
on http://localhost:7441 in the Development environment: `appsettings.Development.json` points it
at a `billing_dev` database on the stack's Postgres (port 7410). Kafka is left at its default on
purpose; set `Kafka__BootstrapServers=localhost:7411` and a separate `Kafka__ConsumerGroupId` only
if a second billing should publish real invoice events next to the stack's.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `ConnectionStrings__Billing` | required | Npgsql connection string of the billing database |
| `JWT_SECRET` | required | Secret the api signs its HS256 tokens with |
| `Kafka__BootstrapServers` | `kafka:9092` | Broker list |
| `Billing__AutoIssueAfterHours` | `24` | Hours after `endsAt` when drafts are issued |
| `Billing__AutoIssueGraceMinutes` | `10` | Minimum time a draft exists before auto-issue |
| `Billing__AutoPayIssuedOlderThanDays` | unset (off) | Demo: pay issued invoices older than this |
| `Billing__DemoPlanPath` | unset (off) | Demo: JSON file `{"unpaidAppointmentIds": [...]}` whose invoices auto-pay leaves issued; billing does not start when it cannot be read |
| `Billing__SchedulerIntervalSeconds` | `60` | How often the scheduler runs |
| `Billing__SchedulerBatchSize` | `200` | Invoices the scheduler issues or pays per step |
| `Kafka__ConsumerGroupId` | `billing` | Consumer group |
| `Kafka__BillingTopicPartitions` | `3` | Partitions when the relay creates `petportal.billing` |
| `Kafka__BillingTopicReplicationFactor` | `1` | Replication factor of that topic |
| `Kafka__OutboxBatchSize` | `100` | Outbox rows the relay publishes per batch |
| `Kafka__OutboxPollMilliseconds` | `1000` | Relay poll interval when the outbox is empty |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset (off) | OTLP collector base URL; telemetry is on only when set |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | `http/protobuf` | `grpc` for an OTLP/gRPC endpoint (port 4317) |
| `OTEL_SERVICE_NAME` | `billing` | Service name on traces, metrics and logs |
| `OTEL_RESOURCE_ATTRIBUTES`, `OTEL_EXPORTER_OTLP_HEADERS`, other `OTEL_*` | unset | Standard SDK settings |

## Telemetry

With `OTEL_EXPORTER_OTLP_ENDPOINT` set, billing sends OTLP traces, metrics and logs (ADR 0025):

- Traces: ASP.NET Core requests (health probes excluded), HttpClient, Npgsql commands (only inside
  a traced operation, so idle relay and scheduler polls create no spans), and the `Billing`
  activity source: `<topic> process` (consumer) for every Kafka message and
  `petportal.billing publish` (producer) for every outbox row.
- The consumer reads the Kafka `traceparent` header and starts its span as a child of it. An
  outbox row stores the traceparent of the span that wrote it (`outbox_messages.traceparent`); the
  relay starts the publish span as its child and sends that span's id as the `traceparent` header.
  The CloudEvents envelope is unchanged.
- Metrics: .NET runtime, ASP.NET Core, HttpClient and the gauge `billing.outbox.backlog`
  (unpublished outbox rows, dead rows excluded).
- Logs: every log record is exported with its trace and span id; console logs stay JSON.

## Auth

Bearer JWT from the api: HS256 with the UTF-8 bytes of `JWT_SECRET` (secrets shorter than 32
bytes are zero-padded, which gives the same HMAC), no issuer or audience, 30 s clock skew.
Claims `sub`, `role` (`owner`, `vet`, `admin`, `service`), `clinicId` and `demo`.

- Owners see their own invoices (`ownerUserId == sub`) and never drafts; they pay.
- Vets see and manage every invoice of their clinic and edit its price list.
- Admins and service tokens see everything, optionally filtered by `clinicId`.
- A demo admin (admin token with a `demo` claim) sees only the token's `clinicId`; naming or opening
  another clinic's data is a 404.

An invoice the caller may not see is a 404.

## Endpoints

| Method and path | Who |
|---|---|
| `GET /health`, `GET /api/billing/health` | anyone; database and Kafka checks, Kafka down reports `Degraded` |
| `GET /api/billing/openapi.json` | anyone |
| `GET /api/billing/invoices?status=&petId=&clinicId=&page=&pageSize=` | any role |
| `GET /api/billing/invoices/{id}` | any role |
| `POST /api/billing/invoices/{id}/issue` | vet, draft only |
| `POST /api/billing/invoices/{id}/void` | vet, draft or issued |
| `POST /api/billing/invoices/{id}/pay` with `{ "method": "card" }` | owner, issued only |
| `POST /api/billing/invoices/{id}/lines` with `{ code, quantity }` or `{ description, unitPriceCents, quantity }` | vet, draft only |
| `DELETE /api/billing/invoices/{id}/lines/{lineId}` | vet, draft only |
| `GET /api/billing/price-list?clinicId=` | vet (own clinic), admin and service (with `clinicId`) |
| `PUT /api/billing/price-list` with `{ items: [{ code, name, unitPriceCents }] }` | vet |
| `GET /api/billing/summary?from=&to=&clinicId=` | vet (own clinic), admin and service |

Invoice commands return the updated invoice with its lines. Errors are RFC 7807 problem
details: 400 validation, 401/403 auth, 404 not visible, 409 wrong status, a full invoice or a concurrent change.
`summary` defaults to the last twelve months and returns totals per currency (issued, paid,
outstanding), counts by status and issued and paid amounts per month.

## Test

```sh
dotnet build -warnaserror
dotnet format --verify-no-changes
dotnet test
./coverage.sh
```

Integration tests start Postgres and Kafka with Testcontainers, so Docker must be running.
Only `Billing.Api.IntegrationTests` needs Docker; the other test projects run without it.
`coverage.sh` prints line, branch and method coverage of the five `Billing.*` projects
(migrations excluded) and fails below `MIN_LINE_COVERAGE` (default 90).

`openapi.json` is written by `dotnet build` of `Billing.Api` (Microsoft.Extensions.ApiDescription.Server);
an integration test fails when it differs from the document the service serves. `make contract` from
the repo root builds it with the other four documents and regenerates the web client.

New migrations: `./add-migration.sh <Name>` (runs `dotnet ef` and strips the generated
comments).
