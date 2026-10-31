# 0016. Billing as a separate .NET 10 service

Date: 2026-10-31

## Status

Accepted.

## Context

Invoicing has its own lifecycle (draft, issued, paid, void), its own numbering and money rules,
and a different change rate from the clinical data. It is also the natural place to show a
second runtime in the platform.

## Decision

- `services/billing`: ASP.NET Core minimal API on .NET 10, EF Core with Npgsql and its own
  database `billing`, Confluent.Kafka.
- Invoices are built from events: a completed appointment opens a draft with a consultation line
  and the medications and vaccinations recorded for that pet that day; records that arrive later
  for the same day are appended while the invoice is a draft. Drafts are issued automatically
  after 24 hours; a no-show gets a fee invoice.
- Invoice numbers use the clinic's initials and a yearly sequence (`NP-2026-000123`).
- The service validates the api's JWT itself (HS256, shared secret). Owners see their own issued
  invoices, vets their clinic's, admins and the api's service token everything.
- Its own outbox publishes `invoice.issued`, `invoice.paid` and `invoice.void`.
- xUnit unit tests and integration tests with Testcontainers Postgres and Kafka; a Roslyn test
  fails the build on any comment.

## Consequences

- The browser calls billing directly through nginx (`/api/billing/`); the api calls it
  server-to-server only for the assistant's invoice context.
- Money is integer cents with an ISO currency taken from the clinic's time zone region.
