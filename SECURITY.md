# Security

## Reporting a problem

Please report vulnerabilities privately through GitHub's "Report a vulnerability" on this
repository, not in a public issue. Expect an answer within a week. This is a non-commercial demo
with fictional data; there is no bounty.

## What protects what

- **Accounts:** bcrypt passwords, short-lived access tokens (15 minutes in demo mode) and an
  httpOnly refresh cookie scoped to `/api/v1/auth`; a token version on the user ends every session
  on a password change or deactivation; failed logins are throttled.
- **Tenancy:** every query is scoped by the clinic in the token; owners see only their own pets and
  threads; services check the same claims independently. Integration tests cover cross-owner and
  cross-clinic access, including the demo sandboxes.
- **Service to service:** short-lived tokens with `role: service`, accepted only on internal routes.
- **Uploads:** size limits, magic-byte checks, images re-encoded without metadata, PDFs and DICOM
  rendered server side.
- **Public demo:** a guard on account-changing routes for demo sessions, Turnstile, per-network
  limits on hashed networks (IPv4 address or IPv6 /64), AI budgets with a fallback, nightly reset
  (ADR 0023).
- **Seeded accounts:** every seeded account, including the admin and the sandbox users, has the
  password the README publishes, and password login stays on. That is deliberate for the showcase
  clinics, which hold only fictional data and reset nightly; what it leaves open is listed in the
  threat model.
- **Secrets:** only in untracked `.env` files; gitleaks runs over the whole history in CI.
- **Supply chain and code:** CodeQL for TypeScript, Python and C#, Trivy on the production images,
  Dependabot, an OWASP ZAP baseline against the end-to-end stack (production images of the api and
  web with demo mode on).

The threat model is in [`docs/threat-model.md`](docs/threat-model.md).
