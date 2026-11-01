# e2e

Playwright end-to-end tests against the production images of the api and web.

## Run

```sh
make test-e2e
```

builds and starts the `e2e` profile of `docker-compose.test.yml`: `db-test` (Postgres on tmpfs),
`api-e2e` (runtime image; migrates, seeds and serves with `DEMO_MODE=true`, `AI_PROVIDER=fake`,
jobs off), `web-e2e` (nginx with the built SPA) and the `e2e` runner (the Playwright image with
`tests/`, `fixtures/` and the config mounted). Billing, insights, documents and Kafka are not part
of this stack; tests that need billing data mock it with `fixtures/billing.ts`. The HTML report
and traces of failures land in `report/` (`report/html`, `report/test-results`).

`BASE_URL` (default `http://localhost:8080`) and `API_URL` (default `http://localhost:3000`) point
the tests at another stack, and `SEED_MANIFEST` at the seed manifest the accounts come from.
`make typecheck`, `make lint` and `make format` cover this package too.

`make ui-tour` runs `tour/ui-tour.ts` against the running dev stack and saves a screenshot of every
page at 1440 and 390 px into `report/tour` (`TOUR_AI=1` also asks the models).

## Projects

| Project | Runs | Device |
|---|---|---|
| `smoke` | `tests/auth/login.spec.ts` | Desktop Chrome |
| `chromium` | everything else except `tests/phone/`, after `smoke` passes | Desktop Chrome |
| `phone` | `tests/phone/`, after `smoke` passes | Pixel 7 |

Two workers, fully parallel, no retries.

## Fixtures

- `fixtures/seed.ts`: reads `backend/src/domain/seed/manifest.json` and gives clinics, users,
  pets, credentials and login and home URLs by key.
- `fixtures/auth.ts`: log in through the UI, register a new owner, and `contextFor`, which caches
  a signed-in storage state per user.
- `fixtures/api.ts`: `apiAs(userKey)` for an API request context with a bearer token, and
  `freeSlotStart` to find a bookable slot.
- `fixtures/demo.ts`: start a demo sandbox, switch role, and layout checks (no horizontal
  overflow, element in the viewport).
- `fixtures/billing.ts`: route mocks for the billing endpoints.
- `fixtures/assets/`: upload files (`rocky.png`, `not-an-image.svg`).

## Conventions

- Find elements with `getByTestId` (`data-testid` in the app), not CSS classes or copy.
- No shared mutable state: tests run in parallel against one seeded database, so a test that
  changes data creates its own (a clinic, owner, pet or booking with a unique name or free slot)
  or uses a demo sandbox, and never edits seed rows other tests read.
- One spec file per feature, grouped by portal (`owner/`, `vet/`, `admin/`), plus `api/` for
  authorization checks over HTTP and `phone/` for the phone layout.
