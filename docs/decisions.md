# Design decisions

## Why it is built this way

### Single repository, three independent packages

One git repository with three packages: `services/portal/` (the api), `frontend/`, `e2e/`. Each has
its own `package.json`, `pnpm-lock.yaml`, Dockerfile and scripts. Nothing ties them together
except:

- the root compose files and `Makefile`,
- `scripts/` (repo-level mechanical checks),
- `services/portal/openapi.json`, consumed by the frontend client generator,
- `services/portal/src/db/seed/manifest.json`, consumed by the e2e fixtures.

Building, testing and running the three packages needs nothing on the host except `docker`,
`docker compose`, `make` and `git`. The kind and Podman targets need `kind`, `kubectl` and
`podman`, and `make coverage` needs the .NET 10 SDK and `uv` for the services.

What follows from it:

- Shared types cross the boundary only through the generated OpenAPI client; there is no
  shared TypeScript package.
- Each package is built and tested in its own container; a dependency change in one package
  never affects another.
- The `tools` compose service (plain `node:24-alpine` with the repo mounted) runs repo-level
  scripts and lockfile generation so no Node is installed on the host.

### Separate entry points: landing page at `/`, clinic login at `/login`, owner portal at `/portal/<clinicname>`

- `/` is the landing page and `/login` the clinic login: an email, no clinic code. Vet emails are unique across clinics
  (migration `0001_vet_email_unique`), so the email identifies the clinic. The staff portal lives under
  `/clinic/*` with no slug in the URL; the clinic comes from the token.
- `/portal/<clinicname>` is the owner login for that clinic (and `/portal/<clinicname>/register`); the owner
  portal lives under `/portal/<clinicname>/*`. `POST /auth/login` with `clinicSlug` matches owners only.
- `<clinicname>` is the clinic's slug, configurable by the clinic's manager on `/clinic/settings` together
  with name, address and hours; the page shows the portal link to hand to owners. `PATCH /clinics/:id`
  therefore accepts the manager of that clinic and a slug change (unique, kebab-case). Admins keep full
  control.
- There is no public clinic directory and no link to `/admin/login` anywhere.

What follows from it:

- A vet who works at two clinics needs two emails; the data model enforces it.
- Renaming the portal changes the owners' URL; the settings page says so.
- e2e fixtures derive login and home URLs from the role.

### Short ids in URLs

Ids in URLs are flickrBase58 short ids produced by `short-uuid` (`frontend/src/utils/ids.ts`): `/portal/north-paws/pets/4Ay6byquhDXTdV` instead of a 36-character UUID. Links encode with `toShortId`; pages decode route and query parameters with `toUuid`, which accepts a raw UUID too. The API and the database never see short ids. A new entity type that gets a detail route must go through the same two functions.

### The AI features run on local models in Docker

Three llama.cpp server containers (`ghcr.io/ggml-org/llama.cpp:server-cuda-b9935`, profile `ai`)
read the models from `MODELS_DIR`:

| Service | Model | Runs on | Used for |
|---|---|---|---|
| `llm` | gpt-oss-20b MXFP4, 32K context, 4 slots | GPU, about 13 GB | chat, tools, JSON answers |
| `embed` | nomic-embed-text v1.5, 768 dimensions | CPU | knowledge retrieval |
| `rerank` | bge-reranker-v2-m3 | GPU, about 1 GB | re-scoring retrieved chunks |

`make up` starts them with the stack, and `make ai-down` stops them to free the GPU. The API talks to them through the
existing `openai-compatible` adapter, which now:

- sends `reasoning_effort` (low by default) so gpt-oss does not spend the answer budget thinking;
- constrains JSON answers with `response_format: json_schema`;
- retries once with twice the token budget when an answer is cut off or empty, then fails;
- sends assistant tool calls back as `tool_calls`, which multi-step analytics needs;
- aborts every call after `AI_TIMEOUT_MS`;
- prefixes embeddings with nomic's `search_query:` / `search_document:`.

Retrieval fetches twelve chunks by vector distance and keeps those the reranker scores at
`AI_RERANK_MIN_SCORE` (-6) or better. If the reranker is down it falls back to a distance cutoff of
`AI_RETRIEVAL_MAX_DISTANCE` (0.4). Both thresholds were measured on the seeded articles with six
owner questions: the right article ranked first for all six after reranking, and unrelated
articles scored -6.6 or lower. Without the reranker, a grapes question sat at the same distance from the
poisons, vomiting and rabbit gut articles.

The model is bad at date arithmetic: it called a 7-day course from two weeks ago current and a
vaccine due in five days overdue. Records therefore reach it with "14 days ago" and "due in 5 days"
already computed (`common/ai/record-facts.ts`), and it is told to use those words.

Tests and the e2e stack keep `AI_PROVIDER=fake`.

What follows from it:

- Knowledge vectors are 768 wide (migration 0003). Changing the embedding model means changing
  `EMBEDDING_DIMENSIONS`, a migration, and `make reindex-knowledge`.
- The GPU is shared with anything else on the machine. With the models up, about 2 GB of VRAM is
  left; `make ai-down` before starting another large model.
- Answers take one to four seconds. Triage runs inside the booking request with an eight-second
  deadline and is skipped, not failed, when the model is slow or down. Every other AI feature
  shows a retryable error in place.

### No comments in code

The code has no comments. What a comment used to say goes into a name, a type, a test or the README of that part.
Stylelint rejects comments in the frontend CSS.

Admin-only `clinicId` fields use the named schemas `AdminClinicId` and `AdminArticleClinicId`,
which also document the rule in the OpenAPI output, and the audit checks for those names.

What follows from it:

- Generated files (`frontend/src/api/generated/`) keep the comments their generator
  writes; they are excluded from linting.
- A reviewer who wants an explanation asks for a better name or a line in the README, not a comment.

### The interface

The visual and layout rules (type, frame, forms, status, tables, phone layouts) are in the Design section of [`frontend/README.md`](../frontend/README.md).

### Kafka and a transactional outbox written by triggers

- Kafka 4.1 in KRaft mode (one node in compose, a StatefulSet in Kubernetes).
- Postgres triggers on `appointments` (insert, status change) and `records` (insert) write a
  CloudEvents 1.0 envelope into `outbox_events` in the same transaction as the change. Every write
  path is covered without touching the services, and a rolled-back change leaves no event. Later
  triggers on `pets`, `messages` and notifications follow the same pattern.
- A relay in the api takes a transaction-level advisory lock, so only one relay publishes at a time,
  reads unpublished rows in `sequence` order, publishes them with kafkajs and marks them published in
  the same transaction. Failures keep the rows, count attempts and back off up to 30 seconds. After
  three failed attempts a batch is published one event at a time, and an event that keeps failing
  for a non-transient reason is set aside (`dead_at`) after six.
- Topics are keyed by the aggregate (appointment id, pet id) so one aggregate's events stay
  ordered within a partition.
- Consumers are idempotent on the envelope id and tolerate out-of-order arrival across topics.
- The api consumes billing and insights events into notifications, skipping events older than
  seven days so the seed's history replay doesn't flood inboxes.
- The contract lives in `contracts/` as JSON Schemas; the api, billing and insights each test
  their events against it.

What follows from it:

- The event payload is built in SQL (`0006_event_triggers.sql`, `0007_event_clinic_name.sql`);
  changing it means a migration and a schema update together.
- Seeding publishes two years of history, which billing and insights rebuild from; `make reset`
  drops Kafka and their databases so they rebuild cleanly.

### Kubernetes manifests and a Podman pod beside Compose

- `deploy/k8s`: a kustomize base (namespace, Postgres and Kafka StatefulSets, api, web, billing,
  campaigns, insights, documents and Mailpit Deployments with probes, non-root and read-only root
  filesystems, a migrate Job, an Ingress), components for the seed, the
  local models (GPU requests), api scaling, demo mode, telemetry and the Mailpit UI, and the
  overlays `local`, `local-demo` and `local-telemetry` for kind and `cluster` for a registry-backed
  cluster.
- The api runs one replica by default. The opt-in `api-scaling` component adds an HPA (two to four
  replicas) and a PodDisruptionBudget; the replicas share their sockets through the Postgres adapter.
- `deploy/podman`: the same images as one pod for `podman kube play`, because kube play has no
  Services; the containers talk over the pod's localhost.
- Both paths were verified end to end when they were added: on kind (login, appointments, invoices
  arriving through Kafka, insights health through the Ingress) and on Podman 5.8. `make kube-up` and
  `make podman-up` start them.

What follows from it:

- The gateway in Kubernetes resolves the web app, the api and the services through the cluster
  DNS with full service names, set in `gateway.env`.
- The manifests are validated with kubeconform (`make kube-check`).

### Configurable AI provider: local models or OpenRouter

- `AI_PROVIDER` is `fake`, `openai-compatible` (local llama.cpp) or `openrouter`. The root `.env`
  holds `AI=openrouter` and `OPENROUTER_API_KEY`; `make` then adds `compose/openrouter.yml`,
  which switches the api, the seed job and insights. The key never goes into git; `.env.example`
  lists the variables.
- OpenRouter chat: `openai/gpt-oss-120b` (the same family as the local gpt-oss-20b), with
  `provider: { data_collection: "deny", zdr: true, sort: "throughput" }` so only providers that
  neither store nor train on prompts are used.
- Embeddings: `openai/text-embedding-3-small` with `dimensions: 768`, the size the vector column
  already has, so no migration is needed; switching provider needs `make reindex-knowledge` (a reset
  re-embeds anyway). No query or document prefixes.
- OpenRouter has no rerank models, so retrieval falls back to vector distance alone with a
  provider-specific threshold (`OPENROUTER_RETRIEVAL_MAX_DISTANCE`, 0.65, measured: the nearest
  correct article sat at 0.62 and the nearest wrong one at 0.66).
- Every chat, embedding and rerank call reports tokens and, from OpenRouter, the cost in dollars;
  the api adds them up per day, provider and kind in `ai_usage`. The AI budgets build on this.

What follows from it:

- Retrieval eval on OpenRouter: 16 cases, hit@1 1.000, MRR 1.000.
- Prompts leave the machine when OpenRouter is chosen; the privacy notice says so.

### Telemetry: OpenTelemetry, Tempo, Loki, Prometheus and Grafana

- **OpenTelemetry everywhere, one collector.** Services send OTLP to an OpenTelemetry Collector,
  which forwards traces to Tempo, logs to Loki and metrics to a Prometheus scrape endpoint. Grafana
  reads all three, with datasources and the "demo health, events and AI" dashboard provisioned from
  `deploy/telemetry`. `TELEMETRY=1` adds the stack to compose; Grafana binds to `BIND_ADDR`
  (127.0.0.1 by default).
- **The api** loads `dist/telemetry.js` with `--import`. It does nothing unless
  `OTEL_EXPORTER_OTLP_ENDPOINT` is set; then it starts the Node SDK with HTTP, Fastify, pg and pino
  instrumentation, log export, and three gauges of its own: outbox backlog, AI calls today and AI
  spend today.
- **The other services.** Billing and campaigns use the .NET OpenTelemetry SDK; insights and
  documents use the Python SDK through `services/libraries/petportal-service`. They export to the same collector.
- **Trace context across the outbox.** Domain events are written by database triggers, which cannot
  see the request's span. The pg instrumentation's SQL commenter appends `traceparent='…'` to each
  statement; the trigger reads it back with `current_query()` and stores it in
  `outbox_events.traceparent`. The relay sends it as a Kafka `traceparent` header, and consumers
  start their span as a child of it. Billing, campaigns and insights store `traceparent` in their
  own outboxes the same way, so their events lead back into the same trace. The CloudEvents
  envelope stays unchanged, because the Python consumers reject unknown envelope fields.
- **Errors.** `ERRORS=1` adds GlitchTip (Sentry-compatible) with its own Postgres and Valkey; the
  api reports to it when `SENTRY_DSN` is set and the web app when `VITE_SENTRY_DSN` is set.
- **Privacy.** The collector deletes client address attributes; request logs carry a salted hash
  of the network instead of the IP; Tempo and Loki keep 72 hours, Prometheus 3 days.

What follows from it:

- Queries carry a short comment; Postgres ignores it.
- One trace follows a booking from the browser through the api, the outbox and Kafka into billing
  and back.
- **Logs of every service.** With `TELEMETRY=1` an Alloy container reads the output of every
  container of the compose project through the Docker socket (mounted read-only) and pushes it to
  Loki with the labels `service`, `container` and `source="container"`. The dashboard
  `deploy/telemetry/grafana/dashboards/petportal-logs.json` reads those streams. Every service
  writes one line per request and none for health probes: the gateway (`log_format json`), the api
  (`common/observability/request-log.ts`, with the gateway's `X-Request-Id` as `reqId`), the .NET
  services (`RequestLog` in `PetPortal.Hosting.AspNetCore`) and the Python services (uvicorn's
  access line, with probes filtered in `petportal_service.logging_setup`).

### One gateway, one error format, one merged contract

- **A gateway container is the single entry point** (`services/gateway`). It routes `/api/v1/`
  and `/socket.io/` to the api, `/api/billing/`, `/api/campaigns/`, `/api/insights/` and
  `/api/documents/` to their services, `/api/openapi.json` to the merged document and everything
  else to the web container, which only serves the built files. Upstreams are resolved per
  request, so the gateway starts before the services. Compose publishes the gateway on
  `WEB_PORT`; the dev app has its own gateway (`gateway-dev`, in front of `api-dev`) and Vite
  proxies `/api` and `/socket.io` to it; the e2e stacks, the kind cluster (the ingress points at
  the gateway) and the Podman pod run it the same way.
- **One error format: RFC 9457 problem details** (the successor of RFC 7807). Every service
  answers errors with `application/problem+json` and the body `type` (`about:blank`), `title`
  (the status phrase), `status`, `detail` (the message a person reads), `code` (a machine code
  per status, the same in every service) and optional `errors`, a list of `{ path, message }`.
  Each service publishes the same `ProblemDetails` and `FieldError` components and the same
  `bearerAuth` scheme: the api from TypeBox, the .NET services from `PetPortal.Hosting.AspNetCore`
  (`ProblemShape`, `Problem`, `ProblemDocumentTransformer`), the Python services from
  `petportal-service`.
- **One merged contract.** `make openapi-gateway` joins the five documents with Redocly
  (`services/gateway/merge-openapi.sh`, pinned image) into `services/gateway/openapi.json`. The
  join fails when two services publish the same path or operation id, or one schema name with
  different content, so the shared components must stay identical. Health endpoints are not
  in the documents. The web app generates one client from the merged document.

What follows from it:

- The browser talks to one origin in every environment; no frontend code knows where a service
  runs.
- A service that changes its error shape or reuses another service's schema name breaks
  `make contract-check` before it can be pushed.
- The insights record candidates have their own schema names (`ExtractedWeight`, ...), and their
  optional fields are left out rather than null, so the vet import sends a candidate as the
  create-record body unchanged.

## Design questions

The questions this design usually raises, answered from the code as it is.

### How does a change in the api become an event?

Through a transactional outbox. Postgres triggers on `appointments`, `records`, `pets`,
`messages` and `notifications` (`services/portal/src/db/migrations/0006_event_triggers.sql`, `0016`,
`0020`, `0026`) call
`petportal_enqueue_event`, which inserts a CloudEvents envelope into `outbox_events` in the same
transaction as the change. Either both commit or neither does, so there is no window where the row
changed but the event was lost, or the event went out for a change that rolled back. Putting the
writes in triggers means no code path, including the seed, can forget to emit.

A relay (`services/portal/src/jobs/outbox-relay.job.ts`) polls every 500 ms, takes
`pg_try_advisory_xact_lock` so only one api instance relays at a time, reads pending rows in
`sequence` order in batches of 200, publishes them with `acks=-1`, and marks them published in the
same transaction.

### What delivery guarantee do consumers get?

At least once. A crash after Kafka acknowledged a batch but before the transaction committed sends
that batch again. Every consumer is idempotent by event id: the api records handled ids in
`consumed_events`, billing, campaigns, insights and documents in their own `processed_events`. A
replay of the whole history after `make reset` is the same mechanism at scale.

### How is ordering handled?

Kafka orders within a partition, so each topic is keyed by the entity whose events must stay in
order: appointments by appointment id, records and pets by pet id, messages by conversation id
(three partitions each). The relay publishes in outbox `sequence` order with one in-flight request,
so a key's events reach their partition in commit order.

Consumers still tolerate disorder across topics. A staff booking inserts an appointment as
`confirmed` with no `requested` before it; billing creates or updates the invoice from
whatever state arrives and orders by event time; insights rebuilds its projection rows by upsert.

### Consumer groups

Each service has its own group (`api`, `billing`, `campaigns`, `insights`, `documents`), so every
service sees every event; instances of one service share their group's partitions. Groups start from the
earliest offset, which is what lets a fresh billing database rebuild itself from history.

### What happens when something fails?

- Publishing fails: the relay keeps the rows, records the error, backs off and retries. After three
  failed attempts it publishes the batch one event at a time, and a single event that fails six times
  is marked dead (`dead_at`) and skipped, so one poison event cannot block the partition behind it;
  dead rows stay in the table for inspection.
- A handler fails: the api's consumer retries a message up to five times, then logs it as skipped
  and moves on (`poisonGuard` in `services/portal/src/jobs/event-platform.ts`). Billing, insights and
  documents skip a message that is not a valid event and retry anything else with backoff until it
  succeeds, so a lasting failure holds their partition instead of losing an invoice. There is no
  separate dead-letter topic; the outbox and the logs are the record.
- A service is down: its events wait in Kafka; the others carry on. The api answers without billing
  or insights where it can: a briefing is written from the facts that arrived and is not cached
  until every source answers, and the assistant leaves out invoice facts.

### How do contracts evolve?

Every event type carries its version (`petportal.appointment.completed.v1`). JSON Schemas in
`contracts/events/` describe the envelope and each payload, and the api, billing, campaigns,
insights and documents each test what they produce and consume against them in their own language. Adding an
optional field is backward compatible; renaming or removing one means a `.v2` type published next
to `.v1` until every consumer has moved. Trace context travels in a Kafka header rather than the
envelope because the Python consumers reject unknown envelope fields, which is the strictness the
contract wants.

### Who owns which data?

No service reads another's database. The api owns clinics, users, pets, appointments, records,
messages and knowledge; billing owns invoices and payments; campaigns owns campaigns, deliveries
and unsubscribes; insights owns its projection, models and risk scores; documents owns files and
templates. When documents needs invoice lines or visit data
for a PDF, it asks billing and the api over HTTP with a short-lived service token (`role: service`)
rather than reaching into their tables. Every service checks tenancy itself from the clinic in the
user's token.

### Why not a monolith?

For a real clinic a modular monolith would be the better choice: one deployable, one database,
transactions instead of events, far less to operate. The api is already shaped that way inside,
with controllers, services and repositories kept apart by dependency rules. The extra services
exist to show the seams (an outbox, contracts, idempotent consumers, three runtimes, independent
databases) and to have something real to trace, test and talk about. The cost shows up exactly
where you would expect: eventual consistency (an invoice appears seconds after a visit is
completed), more moving parts to test, and a reset that has to rebuild five databases.

### How do AI features fail safely?

Every model call goes through one provider interface. In tests it is a fake; locally it
is llama.cpp; with `AI=openrouter` it is OpenRouter with providers that neither store nor train on
prompts. Each call records tokens and cost per day. In demo mode a budgeted provider
answers from the fake model once a session, network or global budget is spent, and says so, instead
of failing. AI output never changes data on its own: refined notes, drafted replies and imported
records are proposals a person accepts.
