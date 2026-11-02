# Contributing

## Workflow

1. Branch from `main` (`feature/…`, `fix/…`). Small pull requests, one concern each.
2. Once per clone run `make hooks`; the pre-push hook then runs `make check` and
   `make test-e2e-layout` (the geometry gate) before every push.
3. Run the gates locally before pushing: `make check`, and `make test-int` when you touched the
   api's data access, `make test-e2e` when you touched a page. Services and tools have their own:
   `make -C services/insights check`, `make -C services/documents check`,
   `cd services/billing && ./coverage.sh`, `cd services/campaigns && ./coverage.sh`, `make seedgen-check`, `make meddata-check`.
4. Open a pull request. CI runs the same gates plus end to end, coverage and security scans (the
   three workflows in `.github/workflows/`); ask the area's owner (see the team table in the
   README) for a review.
5. A decision that changes the architecture, a contract or a security property gets an ADR in
   `docs/adr/` in the same pull request (copy the format of the latest one).

## Conventions CI enforces

- **No comments in code** (ADR 0013). Names and small functions carry the meaning; the why goes in
  the commit message or an ADR. ESLint, Stylelint, an audit script and the Python tests reject them.
- **Layers in the api** (ADR 0003): controllers import services, schemas and common; services
  import repositories and common, never other services; the domain imports nothing above it.
  `dependency-cruiser` fails the build otherwise.
- **The audit** (`make audit`, `scripts/audit.sh`) forbids `any`, `as unknown as` and `console.*` in the
  api, `process.env` outside `backend/src/common/config.ts`, `fetch` outside
  `frontend/src/api/`, inline styles in the frontend, `.only`/`.skip` in tests, `waitForTimeout` in
  end-to-end tests, and TODO/FIXME (known gaps go in `docs/PROGRESS.md`).
- **Frontend:** one component per folder with its own CSS file nested under the component's root
  class, MUI components, no inline styles, every page usable at 390 px.
- **Python:** ruff, ruff format and mypy strict; tests with Testcontainers in the services;
  coverage minimums.
- **.NET:** nullable enabled, warnings and analyzers as errors, 90% line coverage.
- **Contracts:** event payloads change only through `contracts/events/`; every producer and
  consumer tests against the schemas.
- **Migrations:** `make generate`, then rename the file to say what it does and update
  `meta/_journal.json`.

## Commits

Imperative subject under about 70 characters, a body that says why. Never commit `.env` files or
keys; `.env.example` and `backend/.env.example` list the variables with safe defaults.
