# 0002. Single repository, three independent packages

Date: 2026-10-13

## Status

Accepted. Amended by ADR 0016, ADR 0017, ADR 0020 and ADR 0026, which add `services/billing`,
`services/insights`, `services/documents` and `services/campaigns` as further packages, with
`services/libraries/petportal-service` holding the Python code insights and documents share.

## Context

The backend (Fastify), the frontend (React) and the end-to-end suite (Playwright) are
developed and tested together, and the e2e suite needs both of the others running. Workspace
tooling (pnpm workspaces, Turborepo, Nx) adds a layer that the contributors would have to
learn before they can read the code, and it encourages sharing code across the boundary
that the OpenAPI contract is supposed to own.

## Decision

One git repository with three packages: `services/portal/` (the api), `frontend/`, `e2e/`. Each has
its own `package.json`, `pnpm-lock.yaml`, Dockerfile and scripts. Nothing ties them together
except:

- the root compose files and `Makefile`,
- `scripts/` (repo-level mechanical checks),
- `services/portal/openapi.json`, consumed by the frontend client generator,
- `services/portal/src/domain/seed/manifest.json`, consumed by the e2e fixtures.

Building, testing and running the three packages needs nothing on the host except `docker`,
`docker compose`, `make` and `git`. The kind and Podman targets need `kind`, `kubectl` and
`podman`, and `make coverage` needs the .NET 10 SDK and `uv` for the services.

## Consequences

- Shared types cross the boundary only through the generated OpenAPI client; there is no
  shared TypeScript package.
- Each package is built and tested in its own container; a dependency change in one package
  never affects another.
- The `tools` compose service (plain `node:24-alpine` with the repo mounted) runs repo-level
  scripts and lockfile generation so no Node is installed on the host.
