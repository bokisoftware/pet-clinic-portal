# 0004. Manual dependency injection in app.ts

Date: 2026-10-13

## Status

Accepted

## Context

Tests need to swap the clock, the AI provider, the real-time publisher and, for unit tests,
the repositories. DI containers (Awilix, tsyringe, InversifyJS) do this with decorators or
string tokens, which hide the object graph from a reader and add a framework to learn.

## Decision

Every service and repository is a class that takes its dependencies as constructor
arguments. `buildDeps(config, overrides)` in `services/portal/src/app.ts` is the single place where
concrete classes are instantiated, and `buildApp` wires controllers to the services it
produced. Repositories declare an interface in the same file
(`export interface PetsRepo` + `export class PetsRepository implements PetsRepo`); services
depend on the interface.

Tests call `buildApp` or `buildDeps` with fakes injected through `overrides`
(`FakeClock`, `FakeProvider`, `FakePublisher`, in-memory repositories under `test/fakes/`).
The jobs CLI (`jobs/run.ts`) reuses `buildDeps` without HTTP.

## Consequences

- The whole object graph is readable top to bottom in one function.
- Adding a dependency means adding a constructor parameter and one line in `buildDeps`.
- There is no lazy resolution, no scopes and no magic; a missing dependency is a compile error.
