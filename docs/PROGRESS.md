# Progress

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
- [x] 23 ADRs 0003–0008 (later: 0009 separate entry points, 0010 readable type and short ids, 0011 pet photos in Postgres)
- [x] 24 Final acceptance

## Known gaps
- [step 22] `frontend/src/api/client.generated.ts`: the only `unknown` left is the `headers: { [name: string]: unknown }` boilerplate openapi-typescript emits for every response; none of the project's schemas produce one.
- [step 01] smoke procedure 16.5: no Playwright MCP is available in this environment, so browser smoke checks run through the `e2e` container (`make test-e2e`) instead of an interactive MCP session. Same assertions, same `data-testid`s.
- [step 01] `make prod-build`: this host's Docker has no buildx plugin, so plain `docker build` cannot use BuildKit cache mounts; the target builds the runtime images through compose instead and tags them `:local`.
