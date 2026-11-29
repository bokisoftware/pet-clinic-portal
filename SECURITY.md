# Security

## Reporting a problem

Please report vulnerabilities privately to the repository owner, not in an issue. This is a
non-commercial demo with fictional data; there is no bounty.

## What protects what

- **Accounts:** bcrypt passwords, single-use login links valid for 15 minutes, OpenID Connect sign-in with PKCE, short-lived access tokens (15 minutes in demo mode) and an
  httpOnly refresh cookie scoped to `/api/v1/auth`; a token version on the user ends every session
  on a password change or deactivation; failed logins are throttled.
- **Tenancy:** every query is scoped by the clinic in the token; owners see only their own pets and
  threads; services check the same claims independently. Integration tests cover cross-owner and
  cross-clinic access, including the demo sandboxes.
- **Service to service:** short-lived tokens with `role: service`, accepted only on internal routes.
- **Uploads:** size limits, magic-byte checks, images re-encoded without metadata, PDFs and DICOM
  rendered server side.
- **Public demo:** a guard on account-changing routes for demo sessions, Turnstile, per-network
  limits on hashed networks (IPv4 address or IPv6 /64), AI budgets with a fallback, a full reset
  with `make demo-reset`.
- **Seeded accounts:** every seeded account except the sandbox users, including the admin, has the
  password the README publishes, and password login stays on. Sandbox users get a random password
  at every seed, so a sandbox is reached only through a lease. That is deliberate for the showcase
  clinics, which hold only fictional data and are rebuilt by every reset; what it leaves open is
  listed in the threat model.
- **Secrets:** real values live only in untracked `.env` files and the git-ignored
  `deploy/k8s/overlays/cluster/secrets.env`; tracked files hold placeholders or local development
  values ([`docs/README.md#credentials-and-secrets`](docs/README.md#credentials-and-secrets)).

The threat model is in [`docs/README.md`](docs/README.md#threat-model-the-public-demo).
