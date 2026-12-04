# Contributing

## Workflow

1. Small commits, one concern each, with a subject that says what changed. A larger change gets a
   short-lived branch.
2. Run the gates locally before pushing: `make check`, and `make test-int` when you touched the
   api's data access, `make test-e2e` when you touched a page. Services and tools have their own:
   `make -C services/insights check`, `make -C services/documents check`,
   `cd services/billing && ./coverage.sh`, `cd services/campaigns && ./coverage.sh` (layout in
   `services/README.md`), `make seedgen-check`, `make meddata-check`.
3. `make coverage` checks the line minimums of every package and `make test-e2e-platform` runs the
   whole platform end to end.
4. A decision that changes the architecture, a contract or a security property is written down in
   the same change, under "Why it is built this way" in the README of the part it changes.

## Conventions

- **No comments in code.** Names and small functions carry the meaning; the why goes in the commit
  message or the README of that part. Stylelint rejects comments in CSS; elsewhere it is a
  convention.
- **Feature folders in the api:** a controller imports its services and schemas, a service its
  repositories and agents, a repository only `db/` and `common/`. Between features only
  repositories, schemas and types cross (plus `NotificationsService`), and `common/` imports no
  feature.
- **Frontend:** one component per folder with its own CSS file nested under the component's root
  class, MUI components, every page usable at 390 px. ESLint rejects inline styles, `sx`, `styled()`
  and emotion. Dates, numbers and money go through `src/utils/format.ts`; ESLint rejects
  `new Intl.*` and `toLocaleString` elsewhere.
- **Size and complexity:** ESLint fails a function over complexity 15, over 80 lines (150 for a
  component), with more than four parameters, with a one-letter name or a shadowed variable, in
  the api and the web app. Ruff fails complexity over 10, more than five arguments and unnamed
  magic numbers in the Python services and tools; tests may compare against literals.
- **Python:** ruff, ruff format and mypy strict; tests with Testcontainers in the services;
  coverage minimums. Record and invoice shapes come from `petportal_service.contracts`, which
  `make contract` generates.
- **.NET:** nullable enabled, warnings and analyzers as errors, 90% line coverage.
- **Contracts:** event payloads change only through `contracts/events/`; every producer and
  consumer tests against the schemas.
- **Migrations:** `make generate`, then rename the file to say what it does and update
  `services/portal/src/db/migrations/meta/_journal.json`.

## Commits

A subject that states the change, a body that says why when the subject cannot. Never commit `.env`
files or keys; `.env.example` and `services/portal/.env.example` list the variables with safe
defaults.
