# 0009. No public clinic directory, no visible admin entry, credentials in the README

Date: 2026-10-13

## Status

Accepted. Overrides section 3 (LandingPage, LoginPage) and section 10 (`GET /clinics`).

## Context

The document's landing page listed every active clinic and linked to the admin login. The product owner
rejected both: which clinics use the portal is not public, and administration is not something a visitor
should see exists. The seeded credentials belong in the README, not in the UI.

## Decision

- `GET /clinics` is removed. `GET /clinics/:slug`, `/:slug/staff` and `/:slug/availability` stay, because the
  login, register and booking pages need them; a slug is a clinic code the clinic hands out.
- The landing page says welcome and has one button: Login. No clinic names, no health, no admin link.
- `/login` takes clinic code, email and password. `/c/:slug/login` still works and pre-fills the code.
  `/admin/login` exists but is linked from nowhere.
- Seeded accounts and the admin URL are documented in `README.md`.

## Consequences

- The e2e landing test goes Welcome → Login → enters a clinic code.
- A deactivated clinic's login page says so and disables login, since the slug lookup still resolves.
