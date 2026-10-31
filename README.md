# Pet Portal

A veterinary portal with three portals (owner, vet, admin) in one React app, one Fastify API, and
Playwright end-to-end coverage. Everything runs in containers; the host needs only `docker`,
`docker compose`, `make` and `git`.

The architecture and build specification is `PET_PORTAL_ARCHITECTURE.md`. Decisions that deviate
from it live in `docs/adr/`. Build progress is tracked in `docs/PROGRESS.md`.

## First run

```sh
cp backend/.env.example backend/.env
cp .env.example .env    # set MODELS_DIR to the folder with the GGUF files (see Local AI)
make reset              # drop volumes, start db, migrate, seed
make up                 # db + local models + api (watch mode) + web (vite)
```

| What | URL |
|---|---|
| Web (dev, vite) | http://localhost:5173 |
| API (dev, direct) | http://localhost:3000 — health at `/health`, docs at `/api/docs` |
| Web (production images, `make serve`) | http://localhost:8080, and from other devices `http://<tailscale-ip>:8080` |
| Postgres (GUI clients only) | localhost:5432, user/password/db `pet_portal` |
| Local models (from this machine only) | chat 127.0.0.1:8180, embeddings :8181, reranker :8182 |

If a host port is already taken, copy `.env.example` to `.env` at the repo root and change the
port variables there. The containers are unaffected; only the host-side mapping moves.

## Production mode on the tailnet

`make serve` runs the production images instead of the dev servers: the API built and run with
`NODE_ENV=production`, and the built frontend served by nginx on `0.0.0.0:${WEB_PORT}`, which
proxies `/api` and the socket to the API. It starts the models, applies migrations, then replaces
the dev `api` and `web` containers; `make up` switches back. The database is the same one, so seed
it with `make reset` first (seeding refuses to run in production).

On a machine with Tailscale (on WSL2, with `networkingMode=mirrored` in `.wslconfig`), any device
on the tailnet opens `http://<tailscale-ip>:${WEB_PORT}` (`tailscale ip -4` prints the address).
The connection is plain HTTP inside the WireGuard tunnel, so the override `docker-compose.serve.yml`
sets `COOKIE_SECURE=false`: browsers drop a `Secure` cookie on an `http://` address other than
localhost, and every reload would log the user out. Without the override, production marks the
refresh cookie `Secure`. After a code change, run `make serve` again to rebuild the images.

## Demo accounts

Every seeded password is `Passw0rd!`.

- Clinic staff log in at http://localhost:5173/ with email and password; the email identifies the clinic.
- Pet owners log in at their clinic's portal: http://localhost:5173/portal/north-paws or
  http://localhost:5173/portal/south-tails. Staff find this link under Settings and can rename the portal.
- The admin console is http://localhost:5173/admin/login and is linked from nowhere.

| Role | Portal | Email |
|---|---|---|
| admin | `/admin/login` | `admin@petportal.local` |
| vet (North Paws) | `/` | `ana.novak@northpaws.local` |
| vet (North Paws) | `/` | `ben.carter@northpaws.local` |
| vet (South Tails) | `/` | `wei.chen@southtails.local` |
| vet (South Tails) | `/` | `lucia.romero@southtails.local` |
| owner | `/portal/north-paws` | `mia.walker@petportal.local` (Max) |
| owner | `/portal/north-paws` | `sam.rivers@petportal.local` (Luna) |
| owner | `/portal/south-tails` | `noah.reed@petportal.local` (Rocky) |
| owner | `/portal/south-tails` | `sam.rivers@petportal.local` (Biscuit; same email, separate account) |

The source of truth for ids and emails is `backend/src/domain/seed/manifest.json`.

## Commands

Run `make help` for the full list. The ones used daily:

| Command | Does |
|---|---|
| `make up` / `make down` / `make logs` | start, stop, follow the dev stack |
| `make serve` | the production images on `0.0.0.0:${WEB_PORT}`, for phones and other machines on the tailnet |
| `make reset` | drop volumes, migrate, seed from scratch |
| `make migrate` / `make seed` / `make generate` | apply migrations, reload seed data, generate a migration from the schema |
| `make openapi` / `make client` | export `backend/openapi.json`, regenerate the frontend client from it |
| `make check` | typecheck + lint + depcruise + components + audit + unit tests (backend and web) |
| `make test-int` | backend integration tests against a disposable Postgres |
| `make test-e2e` | Playwright against the production images; report in `e2e/report/` |
| `make test-all` | all of the above test targets |
| `make ui-tour` | screenshots of every page of the running dev stack at 1440 and 390 px in `e2e/report/tour`, failing on console errors or failed requests; `TOUR_AI=1` also asks the models |
| `make job-vaccination-reminders` / `make job-appointment-reminders` | run a scheduled job once |
| `make ai-up` / `make ai-down` | start only the local models / stop them and free the GPU |
| `make reindex-knowledge` | re-embed every knowledge article, after changing the embedding model |
| `make lock` | regenerate the three `pnpm-lock.yaml` files after editing a `package.json` |
| `make clean-deps` | drop the container-owned `node_modules` volumes after a lockfile change |

Package scripts (`pnpm test`, `pnpm dev`, ...) are only ever invoked inside images.

## Dependencies

Dependencies are installed inside the images from the committed lockfiles. To add or change one:

1. edit the package's `package.json`,
2. `make lock` (resolves inside a container, writes the lockfile),
3. `make clean-deps && make up` (rebuilds the images and drops the stale `node_modules` volumes).

## Debugging

- **API**: the dev container runs `tsx watch --inspect=0.0.0.0:9229`. Attach from VS Code with
  `localRoot: ${workspaceFolder}/backend/src`, `remoteRoot: /app/src`, port 9229.
- **Frontend**: browser devtools against vite on port 5173 as usual.
- **Playwright**: `make test-e2e` keeps traces for failed tests in `e2e/report/test-results/`;
  open them with the Playwright trace viewer (https://trace.playwright.dev) from the host browser.
  The HTML report is in `e2e/report/html/`.

## Environment variables

All backend variables are listed with defaults in `backend/.env.example` and validated at
startup by `backend/src/common/config.ts` (section 13 of the architecture document).
Root `.env.example` lists the host port overrides.

## Pet photos

One photo per pet, stored in Postgres (`pet_photos`, ADR 0011). Owners upload, replace and remove it on the pet page; clinic staff see it on the patient list and page and can replace it. JPEG, PNG, WebP and AVIF up to 5 MB; the type is read from the bytes. The seed gives Max a dog photo and Luna a cat photo from `backend/src/domain/seed/assets/`.

## Local AI

The AI features run on models on this machine, in three llama.cpp containers that `make up` starts
(ADR 0012). Nothing is sent to an outside service.

| Feature | Where | Model work |
|---|---|---|
| Assistant | owner portal, Assistant | answers about one pet from its records and the clinic's articles, with sources; suggests a visit when the pet needs one |
| Triage | when an owner books | urgency and a one-line note for the vet |
| History summary | vet appointment brief, vet patient page | up to four lines: problems, medicines, weight trend, vaccines due |
| Visit notes | vet appointment page | turns raw notes into diagnosis, medicines and follow-up date; writes the owner's summary |
| Article drafts | admin Knowledge, "Draft with AI" | a first draft from the title |
| Analytics | admin Analytics | answers questions with database look-ups it shows underneath |

Requirements: an NVIDIA GPU with 16 GB and the NVIDIA container runtime. The models, which
`MODELS_DIR` in the root `.env` points to:

```sh
hf download ggml-org/gpt-oss-20b-GGUF gpt-oss-20b-MXFP4.gguf --local-dir ~/models
hf download nomic-ai/nomic-embed-text-v1.5-GGUF nomic-embed-text-v1.5.f16.gguf --local-dir ~/models
hf download gpustack/bge-reranker-v2-m3-GGUF bge-reranker-v2-m3-FP16.gguf --local-dir ~/models
```

The containers take about 14 GB of VRAM. Run `make ai-down` before starting another large model on
the GPU. While the models are down, the stack keeps working: booking skips triage, and the other
features show a retryable error in place. `AI_PROVIDER=fake` in `backend/.env` switches to the
offline scripted provider that the tests use. Any OpenAI-compatible server works through
`AI_BASE_URL`, `AI_EMBED_BASE_URL` and `AI_RERANK_BASE_URL`.

## Code rules

There are no comments in the code (ADR 0013). ESLint, Stylelint and `scripts/audit.sh` fail
`make check` on any comment.


The UI follows ADR 0014: Figtree, a sidebar that becomes a drawer on a phone, forms that open
as full-screen pages on a phone (`FormSheet`), and a coloured dot for statuses instead of
coloured chips. Check a UI change at 390 px as well as on a desktop; `make ui-tour` takes both.
