# 0005. Drizzle ORM with committed SQL migrations

Date: 2026-10-13

## Status

Accepted

## Context

The data model (section 6) relies on Postgres features that full ORMs model poorly or not at
all: `pgvector` columns with an HNSW index, a GiST exclusion constraint on `tstzrange`,
partial unique indexes and a CHECK constraint that ties `role` to `clinic_id`. The team also
wants to read the SQL that runs against the database.

## Decision

Drizzle ORM for typed queries and `drizzle-kit generate` for migrations. The schema lives in
`services/portal/src/domain/schema/*.ts`; generated SQL in `services/portal/src/domain/migrations/` is reviewed
line by line and committed. Where Drizzle cannot express a construct, the generated file is
edited before it is committed:

- `CREATE EXTENSION vector` and `btree_gist` are prepended to the first migration.
- The exclusion constraint `appointments_vet_no_overlap` is appended to it.

Migrations are applied by `domain/migrate.ts` (`make migrate`), never on application boot.
Drizzle numbers migrations from `0000`; the first migration is `0000_initial_schema`, which is
what the architecture document calls "migration 0001".

Seeding is separate (`domain/seed/`): a truncate-and-reload runner. `manifest.json` holds the
fixed ids and credentials of the hand-written fixtures; `generated.json`, written by
`tools/seedgen`, holds the generated clinics and the demo sandboxes.

## Consequences

- Row types come from `$inferSelect`/`$inferInsert`; repositories return them unchanged.
- A committed migration is never edited; schema changes add a new one (`make generate`).
- Migrations carry no comments (ADR 0013); the reason for custom SQL is recorded in this ADR.
