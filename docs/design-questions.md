# Design questions

The questions an interviewer usually asks about this system, answered from the code as it is.

## How does a change in the api become an event?

Through a transactional outbox (ADR 0015). Postgres triggers on `appointments`, `records`, `pets`,
`messages` and `notifications` (`services/portal/src/domain/migrations/0006_event_triggers.sql`, `0016`,
`0020`, `0026`) call
`petportal_enqueue_event`, which inserts a CloudEvents envelope into `outbox_events` in the same
transaction as the change. Either both commit or neither does, so there is no window where the row
changed but the event was lost, or the event went out for a change that rolled back. Putting the
writes in triggers means no code path, including the seed, can forget to emit.

A relay (`services/portal/src/jobs/outbox-relay.job.ts`) polls every 500 ms, takes
`pg_try_advisory_xact_lock` so only one api instance relays at a time, reads pending rows in
`sequence` order in batches of 200, publishes them with `acks=-1`, and marks them published in the
same transaction.

## What delivery guarantee do consumers get?

At least once. A crash after Kafka acknowledged a batch but before the transaction committed sends
that batch again. Every consumer is idempotent by event id: the api records handled ids in
`consumed_events`, billing, campaigns, insights and documents in their own `processed_events`. A
replay of the whole history after `make reset` is the same mechanism at scale.

## How is ordering handled?

Kafka orders within a partition, so each topic is keyed by the entity whose events must stay in
order: appointments by appointment id, records and pets by pet id, messages by conversation id
(three partitions each). The relay publishes in outbox `sequence` order with one in-flight request,
so a key's events reach their partition in commit order.

Consumers still tolerate disorder across topics. A staff booking inserts an appointment as
`confirmed` with no `requested` before it (ADR 0019); billing creates or updates the invoice from
whatever state arrives and orders by event time; insights rebuilds its projection rows by upsert.

## Consumer groups

Each service has its own group (`api`, `billing`, `campaigns`, `insights`, `documents`), so every
service sees every event; instances of one service share their group's partitions. Groups start from the
earliest offset, which is what lets a fresh billing database rebuild itself from history.

## What happens when something fails?

- Publishing fails: the relay keeps the rows, records the error, backs off and retries. After three
  failed attempts it publishes the batch one event at a time, and a single event that fails six times
  is marked dead (`dead_at`) and skipped, so one poison event cannot block the partition behind it;
  dead rows stay in the table for inspection.
- A handler fails: the api's consumer retries a message up to five times, then logs it as skipped
  and moves on (`poisonGuard` in `services/portal/src/jobs/event-platform.ts`). Billing, insights and
  documents skip a message that is not a valid event and retry anything else with backoff until it
  succeeds, so a lasting failure holds their partition instead of losing an invoice. There is no
  separate dead-letter topic; the outbox and the logs are the record.
- A service is down: its events wait in Kafka; the others carry on. The api answers without billing
  or insights where it can: a briefing is written from the facts that arrived and is not cached
  until every source answers, and the assistant leaves out invoice facts.

## How do contracts evolve?

Every event type carries its version (`petportal.appointment.completed.v1`). JSON Schemas in
`contracts/events/` describe the envelope and each payload, and the api, billing, campaigns,
insights and documents each test what they produce and consume against them in their own language. Adding an
optional field is backward compatible; renaming or removing one means a `.v2` type published next
to `.v1` until every consumer has moved. Trace context travels in a Kafka header rather than the
envelope because the Python consumers reject unknown envelope fields, which is the strictness the
contract wants.

## Who owns which data?

No service reads another's database. The api owns clinics, users, pets, appointments, records,
messages and knowledge; billing owns invoices and payments; campaigns owns campaigns, deliveries
and unsubscribes; insights owns its projection, models and risk scores; documents owns files and
templates. When documents needs invoice lines or visit data
for a PDF, it asks billing and the api over HTTP with a short-lived service token (`role: service`)
rather than reaching into their tables. Every service checks tenancy itself from the clinic in the
user's token.

## Why not a monolith?

For a real clinic a modular monolith would be the better choice: one deployable, one database,
transactions instead of events, far less to operate. The api is already shaped that way inside,
with controllers, services and repositories kept apart by dependency rules. The extra services
exist to show the seams (an outbox, contracts, idempotent consumers, three runtimes, independent
databases) and to have something real to trace, test and talk about. The cost shows up exactly
where you would expect: eventual consistency (an invoice appears seconds after a visit is
completed), more moving parts to test, and a reset that has to rebuild five databases.

## How do AI features fail safely?

Every model call goes through one provider interface (ADR 0006). In tests it is a fake; locally it
is llama.cpp; with `AI=openrouter` it is OpenRouter with providers that neither store nor train on
prompts (ADR 0022). Each call records tokens and cost per day. In demo mode a budgeted provider
answers from the fake model once a session, network or global budget is spent, and says so, instead
of failing. AI output never changes data on its own: refined notes, drafted replies and imported
records are proposals a person accepts.
