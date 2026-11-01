# Contributing

## Workflow

1. Branch from `main` (`feature/…`, `fix/…`). Small pull requests, one concern each.
2. Run the gates locally before pushing: `make check`, and `make test-int` when you touched the
   api's data access. Services have their own: `make -C services/insights check`,
   `make -C services/documents check`, `cd services/billing && ./coverage.sh`.
3. Open a pull request. CI runs the same gates plus end to end, coverage and security scans; a
   review from the area's owner (see the team table in the README) is required.
4. A decision that changes the architecture, a contract or a security property gets an ADR in
   `docs/adr/` in the same pull request (copy the format of the latest one).

## Conventions CI enforces

- **No comments in code** (ADR 0013). Names and small functions carry the meaning; the why goes in
  the commit message or an ADR. ESLint, Stylelint, an audit script and the Python tests reject them.
- **Layers in the api** (ADR 0003): controllers import services, schemas and common; services
  import repositories and common, never other services; the domain imports nothing above it.
  `dependency-cruiser` fails the build otherwise.
- **The audit** (`make audit`) forbids `any`, `as unknown as`, `process.env` outside
  `common/config.ts` and `fetch` outside `frontend/src/api/`.
- **Frontend:** one component per folder with its own CSS file nested under the component's root
  class, MUI components, no inline styles, every page usable at 390 px.
- **Python:** ruff, ruff format and mypy strict; tests with Testcontainers; coverage minimums.
- **.NET:** nullable enabled, analyzers as errors, 90% line coverage.
- **Contracts:** event payloads change only through `contracts/events/`; every producer and
  consumer tests against the schemas.
- **Migrations:** `make generate`, then rename the file to say what it does and update
  `meta/_journal.json`.

## Commits

Imperative subject under about 70 characters, a body that says why. Never commit `.env` files or
keys; `.env.example` lists every variable with a safe default.
