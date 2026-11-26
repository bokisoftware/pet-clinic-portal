# Contributing

## Workflow

1. Branch from `main` (`feature/…`, `fix/…`). Small pull requests, one concern each.
2. Once per clone run `make hooks`; the pre-push hook then runs `make check` and
   `make test-e2e-layout` (the geometry gate) before every push.
3. Run the gates locally before pushing: `make check`, and `make test-int` when you touched the
   api's data access, `make test-e2e` when you touched a page. Services and tools have their own:
   `make -C services/insights check`, `make -C services/documents check`,
   `cd services/billing && ./coverage.sh`, `cd services/campaigns && ./coverage.sh` (layout in
   `services/README.md`), `make seedgen-check`, `make meddata-check`.
4. Open a pull request.
   `make coverage` checks the line minimums of every package and `make test-e2e-platform` runs the
   whole platform end to end.
5. A decision that changes the architecture, a contract or a security property is written down in
   the same pull request, under "Why it is built this way" in the README of the part it changes.

## Conventions the gates enforce

- **No comments in code**. Names and small functions carry the meaning; the why goes in
  the commit message or the README of that part. ESLint, Stylelint, the audit script and the .NET and Python tests
  reject them.
- **Feature folders in the api**: a controller imports its services and schemas, a
  service its repositories and agents, a repository only `db/` and `common/`; between features only
  repositories, schemas and types cross (plus `NotificationsService`), and `common/` imports no
  feature. `dependency-cruiser` fails `make check` otherwise.
- **The audit** (`make audit`, `scripts/audit.sh`) forbids `any`, `as unknown as` and `console.*` in the
  api, `process.env` outside `services/portal/src/common/config.ts`, `fetch` outside
  `frontend/src/api/`, inline styles in the frontend, `.only`/`.skip` in tests, `waitForTimeout` in
  end-to-end tests, and TODO/FIXME.
- **Frontend:** one component per folder with its own CSS file nested under the component's root
  class, MUI components, no inline styles, every page usable at 390 px. Dates, numbers and money
  go through `src/lib/format.ts`; ESLint rejects `new Intl.*` and `toLocaleString` elsewhere.
- **Size and complexity:** ESLint fails a function over complexity 15, over 80 lines (150 for a
  component), with more than four parameters, with a one-letter name or a shadowed variable, in
  the api and the web app (api controllers and seed data may be longer). Ruff fails complexity over 10, more than five arguments and unnamed
  magic numbers in the Python services and tools; tests may compare against literals. Roslyn fails
  CA1502 (complexity) and CA1506 (coupling) in .NET source.
- **Copied code:** `make duplicates` (part of `make check`) fails on any block of 12 lines or 80
  tokens that appears twice in the web app, the services or the tools.
- **Python:** ruff, ruff format and mypy strict; tests with Testcontainers in the services;
  coverage minimums. Record and invoice shapes come from `petportal_service.contracts`, which
  `make contract` generates.
- **.NET:** nullable enabled, warnings and analyzers as errors, 90% line coverage.
- **Contracts:** event payloads change only through `contracts/events/`; every producer and
  consumer tests against the schemas.
- **Migrations:** `make generate`, then rename the file to say what it does and update
  `services/portal/src/db/migrations/meta/_journal.json`.

## Commits

Imperative subject under about 70 characters, a body that says why. Never commit `.env` files or
keys; `.env.example` and `services/portal/.env.example` list the variables with safe defaults.
