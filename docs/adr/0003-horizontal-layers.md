# 0003. Horizontal layers with downward-only dependencies

Date: 2026-10-13

## Status

Superseded for `services/portal` by ADR 0030 (feature folders).

## Context

Three contributors with mixed backend experience need to find code by what it does, not by
which feature it belongs to. The teaching goal (section 1) asks for every pattern to appear
at most once per concept.

## Decision

The backend is organised in horizontal layers: `controllers/`, `services/`, `domain/`
(schema, repositories, migrations, seed), `schemas/` (TypeBox contracts), `jobs/` and
`common/`. Dependencies point downward only, as drawn in section 4 of the architecture
document. `dependency-cruiser` (`services/portal/.dependency-cruiser.cjs`) encodes the rules and runs
in `make check`.

Deliberate allowances, each visible as a named rule in the config:

- `services/*` may import `services/notifications.service.ts` and nothing else in `services/`.
- `services/*` may import `domain/schema/*` for row types and `schemas/*` for TypeBox data
  schemas (record `data` validation happens in the service, section 7).
- `domain/migrate.ts` and `domain/seed/**` may use `common/logger.ts` and
  `common/validation.ts`; the seed may also use `common/ai/**` because chunks are embedded at
  seed time (section 16.4).
- Repository methods that read across clinics come in two named families: `*AllClinics` for the
  jobs (section 12.6, the only callers outside `domain/repositories/`), and `*ForAdmin` for the
  admin analytics tools, which take an optional `clinicId` because the admin role is the one that
  names a clinic explicitly (section 8). `scripts/audit.sh` enforces the first; the second is
  called only from the admin-facing services (`admin`, `analytics`, `briefing`).

## Consequences

- A new feature touches one file per layer; there is no feature folder to discover.
- Cross-entity logic lives in the service that owns the use case, which receives every
  repository it needs in its constructor.
- An attempt to import across a boundary fails `make depcruise` with the rule name.
