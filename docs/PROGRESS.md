# Progress

The build order below records the original build from `PET_PORTAL_ARCHITECTURE.md`; later work is
in `docs/plans/` and `docs/adr/`. Known gaps lists what was left open; the audit points here instead
of TODO comments.

## Build order (section 19)
- [x] 01 Repo scaffold
- [x] 02 Database + seed foundation
- [x] 03 Clinics (read side) + Auth (API)
- [x] 04 Auth (web + e2e)
- [x] 05 Clinics & staff (API, write side)
- [x] 06 Owners & pets (API)
- [x] 07 Owner portal: pets (web + e2e)
- [x] 08 Records (API)
- [x] 09 Appointments (API)
- [x] 10 Notifications core (API)
- [x] 11 Notification bell (web + e2e)
- [x] 12 Owner portal: records + booking (web + e2e)
- [x] 13 Vet portal: schedule + patients + visits (web + e2e)
- [x] 14 Admin portal: clinics, staff, patients (web + e2e)
- [x] 15 Jobs
- [x] 16 AI foundation (API + admin web)
- [x] 17 Assistant (API + web + e2e)
- [x] 18 Triage (API + web)
- [x] 19 Records agent (API + web)
- [x] 20 Vet brief (API + web)
- [x] 21 Admin analytics (API + web + e2e)
- [x] 22 OpenAPI and client review
- [x] 23 ADRs 0003–0008 (later: 0009 separate entry points, 0010 readable type and short ids, 0011 pet photos in Postgres, 0012 local models in Docker, 0013 no comments in code, 0014 app frame, type and phone forms, 0015 Kafka and outbox, 0016 billing in .NET, 0017 insights in Python, 0018 Kubernetes and Podman, and 0019 to 0025 since)
- [x] 24 Final acceptance

## Known gaps
- [step 22] `frontend/src/api/client.generated.ts`: the only `unknown` left is the `headers: { [name: string]: unknown }` boilerplate openapi-typescript emits for every response; none of the project's schemas produce one.
- [step 01] smoke procedure 16.5: no Playwright MCP is available in this environment, so browser smoke checks run through the `e2e` container (`make test-e2e`) instead of an interactive MCP session. Same assertions, same `data-testid`s.
- [step 01] `make prod-build`: this host's Docker has no buildx plugin, so plain `docker build` cannot use BuildKit cache mounts; the target builds the runtime images through compose instead and tags them `:local`.
- [round 2026-10-31] A deactivated user's open socket stays connected until it reconnects. Every HTTP request and every new socket connection checks the account (15 s cache), so data access stops; pushes to that socket do not.
- [round 2026-10-31] Admins do not see deactivated vets in the staff table. Adding a vet with the same email reactivates the old account instead of failing.
- [round 2026-10-31] Triage runs inside the booking request with an 8 s deadline; a slow model means the booking is saved without an urgency rather than delayed further.
