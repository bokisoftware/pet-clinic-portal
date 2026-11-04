# 0015. Kafka and a transactional outbox written by triggers

Date: 2026-10-31

## Status

Accepted.

## Context

Billing and insights need every appointment change and every new record, in order, without the
api calling them. Publishing to Kafka from a service method after the commit loses events when
the process dies in between, and publishing before the commit sends events for changes that roll
back. Appointments and records are written from services, jobs and the seed.

## Decision

- Kafka 4.1 in KRaft mode (one node in compose, a StatefulSet in Kubernetes).
- Postgres triggers on `appointments` (insert, status change) and `records` (insert) write a
  CloudEvents 1.0 envelope into `outbox_events` in the same transaction as the change. Every write
  path is covered without touching the services, and a rolled-back change leaves no event. Later
  triggers on `pets`, `messages` and notifications (ADRs 0020, 0024 and 0026) follow the same pattern.
- A relay in the api takes a transaction-level advisory lock, so only one relay publishes at a time,
  reads unpublished rows in `sequence` order, publishes them with kafkajs and marks them published in
  the same transaction. Failures keep the rows, count attempts and back off up to 30 seconds. After
  three failed attempts a batch is published one event at a time, and an event that keeps failing
  for a non-transient reason is set aside (`dead_at`) after six.
- Topics are keyed by the aggregate (appointment id, pet id) so one aggregate's events stay
  ordered within a partition.
- Consumers are idempotent on the envelope id and tolerate out-of-order arrival across topics.
- The api consumes billing and insights events into notifications, skipping events older than
  seven days so the seed's history replay doesn't flood inboxes.
- The contract lives in `contracts/` as JSON Schemas; the api, billing and insights each test
  their events against it.

## Consequences

- The event payload is built in SQL (`0006_event_triggers.sql`, `0007_event_clinic_name.sql`);
  changing it means a migration and a schema update together.
- Seeding publishes two years of history, which billing and insights rebuild from; `make reset`
  drops Kafka and their databases so they rebuild cleanly.
