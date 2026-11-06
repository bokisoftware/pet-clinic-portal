# 0030. Feature folders in the portal service

Date: 2026-11-06

## Status

Accepted. Supersedes ADR 0003 for `services/portal`.

## Context

The portal was layered by kind of file (`controllers/`, `services/`, `schemas/`,
`domain/repositories/`), so one feature was spread over four folders. A rule kept the TypeBox schemas
from importing the Drizzle enums, and as a result every enumeration that reaches the HTTP contract was
written twice, along with most request and response shapes.

## Decision

- **One folder per feature** under `src/features/`: controllers, services, the TypeBox schema, the
  repositories of the tables the feature owns, and its AI agents with their prompts.
- **`src/db/`** holds the Drizzle tables, migrations, seed and connection. `src/common/` keeps only
  code with no feature knowledge, grouped into `auth/`, `http/`, `limits/`, `observability/`,
  `clients/`, `events/`, `realtime/` and `ai/`.
- **Between features only repositories, schemas and exported types cross.** `NotificationsService`
  stays the one shared service. Controllers never reach a repository or `db/`.
- **Every enumeration is written once,** in `common/vocabulary.ts`. Drizzle, TypeBox and the TS types
  are built from it.
- **Service input and result types are `Static<>` of the schema** where they describe the same data.

## Consequences

- Routes, the OpenAPI document, the database and the events are unchanged.
- `.dependency-cruiser.cjs` encodes the rules above, and `make depcruise` enforces them.
- Built prompts land in `dist/features/<feature>/agents/` (the Dockerfile copies the `.md` files after
  `tsc`). Migrations and seed land in `dist/db/`, and the compose, Kubernetes and Podman commands run
  `dist/db/migrate.js` and `dist/db/seed/index.js`.
