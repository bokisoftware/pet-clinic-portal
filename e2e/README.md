# e2e

Playwright end-to-end tests against the production images of the api, web and services.

## Stacks

| Target                    | Compose project           | What runs                                                                              | Specs                               |
| ------------------------- | ------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------- |
| `make test-e2e`           | `pet-portal-e2e`          | `db-test`, `api-e2e`, `web-e2e`, `gateway-e2e`, runner `e2e`                           | everything except `tests/platform/` |
| `make test-e2e-platform`  | `pet-portal-e2e-platform` | the above plus Kafka, billing, campaigns, Mailpit, insights, documents and an LLM stub | `tests/platform/` only              |
| `make test-e2e-snapshots` | `pet-portal-e2e`          | the fast stack                                                                         | rewrites the screenshot baselines   |

Both stacks use their own compose project name, so they run next to each other, next to `make up`
and next to `make test-int` (which uses `db-test` in the default project). Each target removes its
containers and volumes when it ends.

**Fast stack** (`e2e` profile of `docker-compose.test.yml`): Postgres on tmpfs, the api runtime image
(migrates, seeds, serves with `DEMO_MODE=true`, `AI_PROVIDER=fake`, jobs and events off), the web image with the
built SPA, the gateway in front of both (the runner's `BASE_URL`), and the runner (the Playwright image with `tests/`, `fixtures/`, `stubs/` and the
config mounted). Tests that need billing data here mock it with `fixtures/billing.ts`; the campaign
pages get theirs from `fixtures/campaigns.ts`, since the campaigns service only runs in the
platform stack.

**Platform stack** (`e2e-platform` profile): the same api with `EVENTS_ENABLED=true`, Kafka on tmpfs,
billing (scheduler every 5 s, drafts auto-issued without grace, demo auto-pay after 21 days),
campaigns (due campaigns picked up every 2 s, links pointing at `http://gateway-platform-e2e`) with
Mailpit, insights, documents, and `llm-e2e`, a Node stub of the OpenAI-compatible chat API (`stubs/llm.ts`).
Insights has no fake model of its own, so records import talks to the stub: for a document that
mentions Hillside Animal Hospital and Biscuit it answers with six records from the sample referral
letter and one record dated 2019-01-01 that the letter never mentions (insights drops it as
ungrounded, the sheet shows "1 entry skipped"); for anything else it answers with no records.
Before the runner starts, `outbox-drained-e2e` waits for the api outbox to be empty and
`consumers-caught-up-e2e` waits until the `api`, `billing`, `campaigns`, `insights` and `documents` consumer
groups have no lag for three checks in a row, so the seeded history (about 30 000 events) is in
every service. That takes two to three minutes after the stack is up.
`tests/platform/campaigns.spec.ts` plays the campaigns demo flow: the sandbox manager drafts a
campaign with AI, saves it, sees Susan Davis among the recipients and sends it; as Susan the bell shows
the message. The runner then reads the email from Mailpit's HTTP API (`MAILPIT_URL`,
`http://mailpit-e2e:8025`; the app never talks to Mailpit), checks its recipient, sender and demo
footer, fetches its open pixel as a mail client would and opens the button's tracking link in
Susan's browser, which lands on the booking page; back as the vet the campaign shows one open and
one click.

Reports land in `report/` (`report/html`, `report/test-results`) for the fast stack and in
`report/platform/` for the platform stack.

`BASE_URL` (default `http://localhost:7400`), `API_URL` (default `http://localhost:7402`) and
`MAILPIT_URL` (default `http://localhost:7420`, platform only) point the tests at another stack, `SEED_MANIFEST` at the seed manifest, and `E2E_STACK=platform` selects
the platform project. `make typecheck`, `make lint` and `make format` cover this package too.

`make ui-tour` runs `tour/ui-tour.ts` against the running dev stack and saves a screenshot of every
page at 1440 and 390 px into `report/tour` (`TOUR_AI=1` also asks the models).

## Projects

| Project                                                      | Stack    | Runs                                                                                       | Device                                      |
| ------------------------------------------------------------ | -------- | ------------------------------------------------------------------------------------------ | ------------------------------------------- |
| `smoke`                                                      | fast     | `tests/auth/login.spec.ts`                                                                 | Desktop Chrome                              |
| `chromium`                                                   | fast     | everything else except `phone/`, `a11y/`, `visual/`, `layout/`, `platform/`, after `smoke` | Desktop Chrome                              |
| `phone`                                                      | fast     | `tests/phone/`, after `smoke`                                                              | Pixel 7                                     |
| `a11y`, `a11y-phone`                                         | fast     | `tests/a11y/`, after `smoke`                                                               | Desktop Chrome, Pixel 7                     |
| `visual`, `visual-phone`                                     | fast     | `tests/visual/`, after `smoke`                                                             | 1440 × 900, 390 × 844 (Pixel 7), UTC, en-GB |
| `layout`, `layout-wide`, `layout-phone`, `layout-phone-wide` | fast     | `tests/layout/`, after `smoke`; `-wide` sets the root font size to 110%                    | Desktop Chrome, Pixel 7                     |
| `platform`                                                   | platform | `tests/platform/`                                                                          | Desktop Chrome                              |

Two workers, fully parallel, no retries.

## Accessibility

`tests/a11y/pages.spec.ts` runs axe (`wcag2a`, `wcag2aa`) on the public pages, the demo entry pages,
the owner, vet and admin portals (seeded accounts), the campaign pages of a clinic manager (Dr. Ann
James) and of the admin (both with `fixtures/campaigns.ts`), and a demo sandbox (vet Today, the
guide panel, owner home), at desktop and phone size. A test fails only on `serious` or `critical`
violations. Known ones are listed in `KNOWN` in the spec by rule and page (and project when only
one size shows it), with the reason; they and every minor or moderate finding are added to the
test as annotations, and each page's full axe result is attached as JSON in the HTML report. Remove
an entry when the app is fixed.

## Layout

`tests/layout/pages.spec.ts` opens every page in `fixtures/pages.ts` (public, owner, vet, the
campaign pages of a clinic manager, admin with its campaign pages, a demo sandbox as vet, with its
campaign pages, and as owner; campaigns are mocked with `fixtures/campaigns.ts`) and `tests/layout/overlays.spec.ts` opens every step of the clinic, owner and admin
tours and of three more walkthroughs, the guide panel, a task card folded and open, the AI mark's
tooltip, the settings in dark mode with a colour theme, analytics with a custom range and its
calendar, the assistant's chat menu and delete
dialog, and the campaign status menu with the send and cancel dialogs;
`tests/layout/phone.spec.ts` (phone projects only) opens the menu drawer.
After each view `expectLayoutSound` (`fixtures/layout.ts`) walks every visible element and fails
when one sticks out of its nearest card, dialog, menu, listbox or tooltip by more than a pixel,
when one sticks out of the screen (sideways for everything, in both directions for fixed
elements), or when text is cut off with an ellipsis while its row still has more than 24 px free.
Elements that are absolutely positioned or clipped by a scrolling or hidden ancestor are left to
the ellipsis check. The `-wide` projects run the same specs with the root font size at 110%, since
Windows font metrics are wider than the Linux ones in the image and tight rows only break there.
Known defects go in `KNOWN` in the spec by page and element with the reason; every page's findings
are attached as JSON, and a failing page attaches its screenshot. `make test-e2e-layout` runs only
these projects; the pre-push hook (`make hooks`) runs them with `make check`.

## Screenshots

`tests/visual/pages.spec.ts` compares login, demo start, how the demo works and privacy (full
page, browser clock fixed at 2026-06-15 10:00 UTC) and, in a demo sandbox, Biscuit's vet page and
the owner home (browser clock fixed at today 12:00 UTC so day-relative labels match the seeded
data). The sandbox shots mask what changes between sandboxes and days: the clinic name, the
signed-in user, the footer, the AI request count, appointment and due dates, and the patient header
facts. Animations are disabled, reduced motion is on, the caret is hidden; the tolerance is 1% of
pixels with a per-pixel threshold of 0.2.

Baselines live in `tests/visual/__screenshots__/<project>/` and are generated only inside the
Playwright image, the same one `make test-e2e` runs: after an intended UI change run
`make test-e2e-snapshots`, look at the new PNGs and commit them.

## Fixtures

- `fixtures/seed.ts`: reads `services/portal/src/db/seed/manifest.json` and gives clinics, users,
  pets, credentials and login and home URLs by key.
- `fixtures/auth.ts`: log in through the UI, register a new owner, and `contextFor`, which caches
  a signed-in storage state per user.
- `fixtures/api.ts`: `apiAs(userKey)` for an API request context with a bearer token, and
  `freeSlotStart` to find a bookable slot.
- `fixtures/demo.ts`: start a demo sandbox, switch role, end the session (`endDemo`, which every
  spec that starts a demo calls in `afterEach` so the pool of 10 sandboxes is not used up by one
  run), and layout checks (no horizontal overflow, element in the viewport).
- `fixtures/billing.ts`: route mocks for the billing endpoints (fast stack only).
- `fixtures/campaigns.ts`: route mocks for the campaigns service (`mockCampaigns`: a draft and a sent
  campaign with stats and an audience preview), fast stack only.
- `fixtures/mailpit.ts`: `waitForEmail` polls Mailpit's search API for an email by recipient and
  subject and returns it; `linkIn` and `openPixelIn` find a link by its text and the open pixel in
  its HTML (platform stack only).
- `fixtures/a11y.ts`: settle a page and run axe with the allow-list.
- `fixtures/layout.ts`: the geometry check and the wide-font switch.
- `fixtures/pages.ts`: every portal page with its ready marker, shared by the axe and layout specs.
- `fixtures/platform.ts`: the page's own access token (from the refresh cookie) for calls to the
  api, billing, documents and the demo scenarios, and a PDF check (status, content type, size,
  `%PDF-` header).
- `fixtures/assets/`: upload files (`rocky.png`, `not-an-image.svg`, `referral-letter.pdf`).

## Conventions

- Find elements with `getByTestId` (`data-testid` in the app), not CSS classes or copy. The few
  exceptions are elements without a test id: the revenue chart (`role="img"` with its label) and
  the masked regions of the screenshots.
- No shared mutable state: tests run in parallel against one seeded database, so a test that
  changes data creates its own (a clinic, owner, pet or booking with a unique name or free slot)
  or uses a demo sandbox, and never edits seed rows other tests read.
- The seed has 10 demo sandboxes and a lease lasts two idle hours unless the session is ended, so
  every spec that starts a demo ends it in `afterEach`; with two workers at most two are leased at
  once. Reuse a session within a test (switch roles, visit several pages) instead of starting
  another one.
- Wait for events (Kafka, billing, the scenario checklist) with `expect.poll` on the api or the
  service, never with fixed sleeps.
- One spec file per feature, grouped by portal (`owner/`, `vet/`, `admin/`), plus `api/` for
  authorization checks over HTTP, `phone/` for the phone layout, `a11y/`, `visual/` and `platform/`.
