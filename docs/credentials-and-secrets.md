# Credentials and secrets

Every password, key and secret the project uses, where it lives and how to change it. Values
written here are local development values only. Real secrets (the OpenRouter key, Turnstile keys,
production database and JWT secrets) are never written into the repository: they live in untracked
`.env` files or in Kubernetes Secrets, and gitleaks runs over the whole history in CI.

## Where secrets live

| File | Tracked | Holds |
|---|---|---|
| `.env` (repo root) | no (`.gitignore`) | switches (`AI`, `DEMO`, `TELEMETRY`, `ERRORS`), ports (including `MAILPIT_PORT`, `MAILPIT_SMTP_PORT`), `PUBLIC_BASE_URL`, `MAILPIT_UI_AUTH`, the SMTP settings (`SMTP_*`, `MAIL_FROM_*`), `OPENROUTER_API_KEY`, Turnstile keys, `DEMO_IP_SALT`, GlitchTip settings |
| `.env.example` | yes | every root variable with a safe empty or default value |
| `backend/.env` | no | api settings for development (database URL, `JWT_SECRET`, AI endpoints) |
| `backend/.env.example` | yes | the same with local values |
| `deploy/k8s/base/secrets.env` | no | Kubernetes Secret for `POSTGRES_PASSWORD`, `JWT_SECRET`, `AI_API_KEY`, `SMTP_USERNAME`, `SMTP_PASSWORD` |
| `deploy/k8s/base/secrets.env.example` | yes | the same with `change-me` values |

Never commit a file without `.example` in its name that holds a key. If a real key ever lands in a
commit, rotate it at the provider first, then remove it from history.

## Seeded accounts

`make reset` seeds these accounts. All share the password **`Passw0rd!`** (from
`backend/src/domain/seed/manifest.json`). They exist for development, tests and the showcase
clinics; a public deployment must change these passwords or skip the showcase users.

| Role | Email | Logs in at |
|---|---|---|
| admin | `admin@test.com` | `/admin/login` |
| vet, manager of North Paws, also administrator | `ann.james@test.com` | `/` or `/admin/login` |
| vet, North Paws | `ben.carter@test.com` | `/` |
| vet, manager of South Tails | `william.clark@test.com` | `/` |
| vet, South Tails | `laura.miller@test.com` | `/` |
| owner, North Paws | `mia.walker@test.com` | `/portal/north-paws` |
| owner, North Paws | `sam.rivers@test.com` | `/portal/north-paws` |
| owner, South Tails | `noah.reed@test.com` | `/portal/south-tails` |
| owner, South Tails | `sam.rivers@test.com` | `/portal/south-tails` |

The generated vets and owners of the four large clinics (`tools/seedgen`) use the same password.
The 25 demo sandbox users get a random password at every seed that nobody knows, so a sandbox can
only be reached through "Try the demo".

## Databases

| Database | User / password | Where |
|---|---|---|
| `pet_portal`, `billing`, `campaigns`, `insights`, `documents` (dev and serve) | `pet_portal` / `pet_portal` | `docker-compose.yml`, published on 127.0.0.1:`DB_PORT` |
| `pet_portal_test` (integration and e2e) | `pet_portal` / `pet_portal` | `docker-compose.test.yml`, not published |
| GlitchTip | `glitchtip` / `glitchtip` in its own Postgres container | `docker-compose.errors.yml`, only with `ERRORS=1`, not published |
| Kubernetes | `POSTGRES_PASSWORD` from `deploy/k8s/base/secrets.env` | Secret `pet-portal-secrets` |

## Tokens and signing secrets

| Secret | Development value | Used for |
|---|---|---|
| `JWT_SECRET` (`backend/.env`) | `change-me-in-dev-this-is-only-a-local-secret` | signs access tokens (and, with a suffix, refresh tokens); billing, campaigns, insights and documents verify with the same secret |
| `JWT_SECRET` (tests) | `test-secret-test-secret-test-secret` | integration and e2e stacks |
| Service tokens | signed with `JWT_SECRET`, `role: service`, short-lived | the api, documents and billing calling each other; campaigns calling the api's internal audience and contact endpoints (`sub` `...a003`, five minutes) |
| Campaign tracking tokens | random 32 characters per delivery, stored in the `campaigns` database | open pixel, click redirect and unsubscribe links in campaign emails; they identify a delivery, not a login |
| `DEMO_IP_SALT` | falls back to `JWT_SECRET` | salt for hashed visitor networks |

Changing `JWT_SECRET` logs everyone out; it must be the same for the api and every service.

## Third-party keys

| Key | Where | Notes |
|---|---|---|
| `OPENROUTER_API_KEY` | root `.env` | only with `AI=openrouter`; set a credit limit on the key at openrouter.ai; rotate there and replace the value |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` | root `.env` | Cloudflare Turnstile on the demo start button; empty turns the check off |
| `SENTRY_DSN`, `VITE_SENTRY_DSN` | root `.env` | GlitchTip project DSN for the api and the web build; empty turns error tracking off |
| `SMTP_USERNAME`, `SMTP_PASSWORD` | root `.env`; Kubernetes: Secret `petportal-secrets` | SMTP login at a real mail provider; empty for Mailpit (the default), and campaigns logs in only when the username is set; rotate at the provider and replace both (see [email.md](email.md)) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURITY`, `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | root `.env`; Kubernetes: `deploy/k8s/base/campaigns.env` | not secret; where campaigns sends email and as whom (defaults: Mailpit, `no-reply@petportal.local`) |

## Local tools

| Tool | Access |
|---|---|
| Grafana (`TELEMETRY=1`) | http://127.0.0.1:3001, anonymous viewer; admin login is Grafana's default `admin` / `admin` until changed |
| GlitchTip (`ERRORS=1`) | http://127.0.0.1:8010 (`GLITCHTIP_PORT`); the first account you register is the admin; `GLITCHTIP_SECRET_KEY` defaults to a development value and must be set before exposing it |
| Kafka and kafka-ui | no authentication; bound to `BIND_ADDR` (127.0.0.1 by default) |
| Mailpit | web UI and API on `BIND_ADDR`:`MAILPIT_PORT` (127.0.0.1:8025), SMTP on `BIND_ADDR`:`MAILPIT_SMTP_PORT` (1025); no login unless `MAILPIT_UI_AUTH` (`user:password`, Mailpit's `MP_UI_AUTH`, no spaces in the password) is set in the root `.env`, which is required whenever `BIND_ADDR` is not 127.0.0.1 because it holds every email the app sends; on Kubernetes the optional `mailpit-ui` component reads it from the Secret `mailpit-ui` (kind dev value: `operator` / `dev-only-mailpit-password`) |
| Node debugger (`make up`) | 127.0.0.1:9229 |

Every published port except the web app binds to `BIND_ADDR`, 127.0.0.1 by default, so nothing
else on the network can reach the databases, Kafka, Mailpit, the model servers, Grafana, GlitchTip or
the debugger. Set `BIND_ADDR=0.0.0.0` in `.env` only on a trusted network.

## Kubernetes

`deploy/k8s/base/secrets.env` (copy `secrets.env.example`) becomes the Secret `pet-portal-secrets`
with `POSTGRES_PASSWORD`, `JWT_SECRET`, `AI_API_KEY`, `SMTP_USERNAME` and `SMTP_PASSWORD`. The demo overlay reads Turnstile keys and
the IP salt from an optional Secret `petportal-demo`; see `deploy/README.md`.
