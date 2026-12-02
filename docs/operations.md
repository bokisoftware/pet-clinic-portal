# Operations

## Containerization and Commands

Nothing is run on the host except `docker`, `docker compose`, `make` and `git`. No local Node, pnpm, Playwright or Postgres. If a command cannot be run through `make`, it is not a supported command.

### Images
- **Backend** (`services/portal/Dockerfile`): `base` → `deps` → `dev` (source bind-mounted, `tsx watch` with the inspector on 9229) and `build` → `runtime` (`node:24-alpine`, non-root, `node --import ./dist/telemetry.js dist/server.js`, health check on `/health`).
- **Frontend** (`frontend/Dockerfile`): `deps` → `dev` (Vite) and `build` → `runtime` (`nginx:alpine` serving the built files).
- **Gateway** (`services/gateway/Dockerfile`): `nginx:alpine` with `gateway.conf` and the merged document; upstreams come from environment variables and resolve per request.
- **E2E** (`e2e/Dockerfile`): the Playwright image, `pnpm playwright test`, reports in the bind-mounted `e2e/report/`.
- Billing and campaigns build from `services/<name>/src/<Name>.Api/Dockerfile`, insights and documents from `services/<name>/Dockerfile`.

### Compose
- `docker-compose.yml`: `db` (pgvector, host port 7410), `kafka` (7411) and `kafka-ui` (7412), `mailpit` (SMTP 7421, UI 7420), `billing`, `campaigns`, `insights`, `documents` (profile `platform`); `llm`, `embed`, `rerank` (llama.cpp, 7430–7432, profile `ai`); `api`, `web` and `gateway` (runtime images, the gateway on `WEB_PORT`, 7400); `api-dev`, `gateway-dev`, `web-dev` and the contract watchers (profile `dev`); `migrate`, `seed`, `tools` (profile `tools`). Ports bind to `BIND_ADDR` (127.0.0.1 by default). `node_modules` lives in named volumes, never bind-mounted from the host.
- `compose/dev.yml`: bind mounts and watch mode; dev API on host port 7402 (inspector 7403), dev web on 7401.
- `compose/serve.yml`: production images for `make serve`, the gateway on `0.0.0.0:WEB_PORT`.
- `compose/test.yml`: `db-test` on tmpfs, `backend-test`, the e2e stack (`api-e2e`, `web-e2e`, `gateway-e2e`, `e2e`) and the platform stack (`*-e2e` services, a stub model server, `e2e-platform`).
- `compose/openrouter.yml`, `compose/demo.yml`, `compose/telemetry.yml` (collector, Tempo, Loki, Alloy, Prometheus, Grafana on 7440), `compose/errors.yml` (GlitchTip on 7450): added by the Makefile from the root `.env` switches.

### Makefile

`make help` prints every target with its description. `make up` starts the shared services only if they are not running. Restart the API or web of the running production stack with `make serve-app`, which keeps the switches from the root `.env`.

### Client generation contract
`services/portal/openapi.json`, the four service OpenAPI documents and `frontend/src/api/generated` are committed. `make contract` exports the five documents in containers and regenerates the client with Hey API; `make contract-check` does the same and fails when anything differs, as the first step of `make check`. During `make up`, `openapi-watch` rewrites `services/portal/openapi.json` on every api save and `client-watch` regenerates the portal client from it..

### Kubernetes and Podman
`deploy/k8s` (kustomize) runs the stack in a kind cluster with ingress-nginx (`make kube-up`, `http://petportal.localtest.me:18080`); `make kube-check` renders and validates the overlays. `deploy/podman` runs it as one pod with `podman kube play` (`make podman-up`, `http://localhost:8088`)..

### Debugging inside the container
API: the dev target runs `tsx watch --inspect=0.0.0.0:9229`; published on 127.0.0.1:7403; attach with `localRoot: ${workspaceFolder}/services/portal/src`, `remoteRoot: /app/src`. Frontend: browser devtools against Vite on `:7401`. Playwright: traces and reports in `e2e/report/`.

## Credentials and secrets

Every password, key and secret the project uses, where it lives and how to change it. Values
written here are local development values only. Real secrets (the OpenRouter key, Turnstile keys,
production database and JWT secrets) are never written into the repository: they live in untracked
`.env` files or in Kubernetes Secrets generated from git-ignored files.

### Where secrets live

| File | Tracked | Holds |
|---|---|---|
| `.env` (repo root) | no (`.gitignore`) | switches (`AI`, `DEMO`, `TELEMETRY`, `ERRORS`), ports (including `MAILPIT_PORT`, `MAILPIT_SMTP_PORT`), `PUBLIC_BASE_URL`, `MAILPIT_UI_AUTH`, the SMTP settings (`SMTP_*`, `MAIL_FROM_*`), `OPENROUTER_API_KEY`, Turnstile keys, `DEMO_IP_SALT`, GlitchTip settings |
| `.env.example` | yes | every root variable with a safe empty or default value |
| `services/portal/.env` | no | api settings for development (database URL, `JWT_SECRET`, AI endpoints) |
| `services/portal/.env.example` | yes | the same with local values |
| `deploy/k8s/base/secrets.env.example` | yes | the base Kubernetes Secret `petportal-secrets`: `POSTGRES_PASSWORD`, `JWT_SECRET`, `AI_API_KEY`, `SMTP_USERNAME`, `SMTP_PASSWORD` with `change-me` or empty values |
| `deploy/k8s/overlays/local/secrets.dev.env` | yes | the same Secret with the local development values, for kind |
| `deploy/k8s/overlays/cluster/secrets.env` | no (`deploy/k8s/overlays/cluster/.gitignore`) | the same Secret with real values, copied from `secrets.env.example` in that folder |

Never commit a real key. If one ever lands in a commit, rotate it at the provider first, then
remove it from history.

### Seeded accounts

`make reset` seeds these accounts. All share the password **`Passw0rd!`** (from
`services/portal/src/db/seed/manifest.json`). They exist for development, tests and the showcase
clinics; anyone who reads the README can log in with them (see the
[threat model](#threat-model-the-public-demo)).

| Role | Email | Logs in at |
|---|---|---|
| admin | `admin@test.com` | `/admin/login` |
| vet, manager of Northpaw, also administrator | `ann.james@test.com` | `/login` or `/admin/login` |
| vet, Northpaw | `ben.carter@test.com` | `/login` |
| vet, manager of Southtail | `william.clark@test.com` | `/login` |
| vet, Southtail | `laura.miller@test.com` | `/login` |
| owner, Northpaw | `mia.walker@test.com` | `/portal/north-paws` |
| owner, Northpaw | `sam.rivers@test.com` | `/portal/north-paws` |
| owner, Southtail | `noah.reed@test.com` | `/portal/south-tails` |
| owner, Southtail | `sam.rivers@test.com` | `/portal/south-tails` |

The generated vets and owners of the four large clinics (`tools/seedgen`) use the same password.
The users of the 10 demo sandboxes get a random password at every seed that nobody knows, so a
sandbox can only be reached through the demo page (`/demo`).

### Databases

| Database | User / password | Where |
|---|---|---|
| `pet_portal`, `billing`, `campaigns`, `insights`, `documents` (dev and serve) | `pet_portal` / `POSTGRES_PASSWORD` from the root `.env` (letters and digits; `pet_portal` when unset). Postgres stores it when the `pgdata` volume is first created, so a later change also needs `ALTER USER pet_portal PASSWORD '...'` | `docker-compose.yml`, published on 127.0.0.1:`DB_PORT` |
| `pet_portal_test` (integration and e2e) | `pet_portal` / `pet_portal` | `compose/test.yml`, not published |
| GlitchTip | `glitchtip` / `GLITCHTIP_DB_PASSWORD` (`glitchtip` when unset) in its own Postgres container | `compose/errors.yml`, only with `ERRORS=1`, not published |
| Kubernetes | `POSTGRES_PASSWORD` of the overlay's secrets file | Secret `petportal-secrets` |

### Tokens and signing secrets

| Secret | Development value | Used for |
|---|---|---|
| `JWT_SECRET` (`services/portal/.env`) | `change-me-in-dev-this-is-only-a-local-secret` | signs access tokens (and, with a suffix, refresh tokens); billing, campaigns, insights and documents verify with the same secret |
| `JWT_SECRET` (tests) | `test-secret-test-secret-test-secret` | integration and e2e stacks |
| Service tokens | signed with `JWT_SECRET`, `role: service`, short-lived | the api, documents and billing calling each other; campaigns calling the api's internal audience and contact endpoints (`sub` `...a003`, five minutes) |
| Campaign tracking tokens | random 32 characters per delivery, stored in the `campaigns` database | open pixel, click redirect and unsubscribe links in campaign emails; they identify a delivery, not a login |
| `DEMO_IP_SALT` | falls back to `JWT_SECRET` | salt for hashed visitor networks |

Changing `JWT_SECRET` logs everyone out; it must be the same for the api and every service.

### Third-party keys

| Key | Where | Notes |
|---|---|---|
| `OPENROUTER_API_KEY` | root `.env` | only with `AI=openrouter`; set a credit limit on the key at openrouter.ai; rotate there and replace the value |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` | root `.env` | Cloudflare Turnstile on the demo start button; empty turns the check off |
| `SENTRY_DSN`, `VITE_SENTRY_DSN` | root `.env` | GlitchTip project DSN for the api and the web build; empty turns error tracking off |
| `SMTP_USERNAME`, `SMTP_PASSWORD` | root `.env`; Kubernetes: Secret `petportal-secrets` | SMTP login at a real mail provider; empty for Mailpit (the default), and campaigns logs in only when the username is set; rotate at the provider and replace both (see [email.md](../services/campaigns/README.md)) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURITY`, `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | root `.env`; Kubernetes: `deploy/k8s/base/campaigns.env` | not secret; where campaigns sends email and as whom (defaults: Mailpit, `no-reply@petportal.local`) |

### Local tools

| Tool | Access |
|---|---|
| Grafana (`TELEMETRY=1`) | http://127.0.0.1:7440, anonymous viewer; admin login is Grafana's default `admin` / `admin` until changed |
| GlitchTip (`ERRORS=1`) | http://127.0.0.1:7450 (`GLITCHTIP_PORT`); the first account you register is the admin; `GLITCHTIP_SECRET_KEY` defaults to a development value and must be set before exposing it |
| Kafka and kafka-ui | no authentication; bound to `BIND_ADDR` (127.0.0.1 by default) |
| Mailpit | web UI and API on `BIND_ADDR`:`MAILPIT_PORT` (127.0.0.1:7420), SMTP on `BIND_ADDR`:`MAILPIT_SMTP_PORT` (7421); no login unless `MAILPIT_UI_AUTH` (`user:password`, Mailpit's `MP_UI_AUTH`, no spaces in the password) is set in the root `.env`, which is required whenever `BIND_ADDR` is not 127.0.0.1 because it holds every email the app sends; on Kubernetes the optional `mailpit-ui` component reads it from the Secret `mailpit-ui` (kind dev value: `operator` / `dev-only-mailpit-password`) |
| Node debugger (`make up`) | 127.0.0.1:7403 |

Every published port except the web app binds to `BIND_ADDR`, 127.0.0.1 by default, so nothing
else on the network can reach the databases, Kafka, Mailpit, the model servers, Grafana, GlitchTip or
the debugger. Set `BIND_ADDR=0.0.0.0` in `.env` only on a trusted network.

### Kubernetes

The Secret `petportal-secrets` holds `POSTGRES_PASSWORD`, `JWT_SECRET`, `AI_API_KEY`,
`SMTP_USERNAME` and `SMTP_PASSWORD`. The base generates it from
`deploy/k8s/base/secrets.env.example`; the `local` overlay replaces it from `secrets.dev.env` and
the `cluster` overlay from a git-ignored `secrets.env` (copy its `secrets.env.example`). The demo
component reads Turnstile keys and the IP salt from the optional Secret `petportal-demo`; see
`deploy/README.md`.
