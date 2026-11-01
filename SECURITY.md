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
- **Public demo:** sign-up and password login off, a guard on account-changing routes, Turnstile,
  per-network limits on hashed /64 groups, AI budgets with a fallback, nightly reset (ADR 0023).
- **Secrets:** only in untracked `.env` files; gitleaks runs over the whole history in CI.
- **Supply chain and code:** CodeQL for TypeScript, Python and C#, Trivy on the images, Dependabot,
  an OWASP ZAP baseline against the running demo.

The threat model is in [`docs/threat-model.md`](docs/threat-model.md).
