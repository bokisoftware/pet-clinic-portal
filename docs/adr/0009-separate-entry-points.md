# 0009. Separate entry points: clinic login at `/`, owner portal at `/portal/<clinicname>`

Date: 2026-10-13

## Status

Accepted. Supersedes the single clinic-scoped login of sections 3, 8, 16.3 and 18.6 and removes the public
`GET /clinics` directory of section 10.

## Context

The document put owners and vets through one login under the clinic slug and listed every clinic on the
landing page. The product owner wants the two audiences kept apart: a clinic goes to the site and logs in;
a pet owner goes to the clinic's own portal link. Which clinics exist is not public, and administration is
not advertised.

## Decision

- `/` is the clinic login: email and password, no clinic code. Vet emails are unique across clinics
  (migration `0001_vet_email_unique`), so the email identifies the clinic. The staff portal lives under
  `/clinic/*` with no slug in the URL; the clinic comes from the token.
- `/portal/<clinicname>` is the owner login for that clinic (and `/portal/<clinicname>/register`); the owner
  portal lives under `/portal/<clinicname>/*`. `POST /auth/login` with `clinicSlug` matches owners only.
- `<clinicname>` is the clinic's slug, configurable by the clinic's manager on `/clinic/settings` together
  with name, address and hours; the page shows the portal link to hand to owners. `PATCH /clinics/:id`
  therefore accepts the manager of that clinic and a slug change (unique, kebab-case). Admins keep full
  control.
- No public clinic directory (`GET /clinics` removed) and no link to `/admin/login` anywhere. Seeded
  credentials live in `README.md`.

## Consequences

- A vet who works at two clinics needs two emails; the data model enforces it.
- Renaming the portal changes the owners' URL; the settings page says so.
- `/c/:slug/...` routes are gone; e2e fixtures derive login and home URLs from the role.
