# Deploy

Two ways to run the production images outside Docker Compose, and the telemetry config compose
uses:

- `k8s/`: Kubernetes manifests built with kustomize.
- `podman/`: one pod for `podman kube play`.
- `telemetry/`: OpenTelemetry Collector, Tempo, Loki, Prometheus and Grafana config, shared by
  `docker-compose.telemetry.yml`, the k8s `telemetry` component and the Podman
  telemetry pods. Its `kustomization.yaml` turns the files into ConfigMaps.

Both run the same ten workloads: Postgres (pgvector), Kafka (KRaft, one node), api, billing,
campaigns, Mailpit (catches every email campaigns sends over SMTP; its UI is for the operator, see Mail below), insights, documents, web (nginx serving the built SPA) and the gateway (nginx routing `/api/*` and `/socket.io/` to the services and everything else to web; ADR 0029). The Ingress points at the gateway. The api
runs with `AI_PROVIDER=fake`, so nothing needs a GPU. Insights AI features (records import) and
the api assistant need the local models, which are optional.
Links in campaign emails use `PUBLIC_BASE_URL` from `base/campaigns.env`
(`http://petportal.localtest.me:18080`); the cluster overlay sets `https://petportal.example.com`.

## Images

The manifests use `petportal/api`, `petportal/web`, `petportal/billing`, `petportal/campaigns`,
`petportal/insights` and `petportal/documents` (and `axllent/mailpit` from Docker Hub). `make kube-images` builds them through compose and tags
`petportal-kube-<name>` as `petportal/<name>:local`.

The host has no buildx, and the api and web Dockerfiles use `RUN --mount=type=cache`, which the
legacy `docker build` rejects. Compose builds with BuildKit. The separate project name keeps the
`pet-portal-*` image tags of the running compose stack untouched.

With Podman: `make podman-images`.

## Kubernetes layout

| Path | What |
|---|---|
| `k8s/base` | Namespace `petportal`, Postgres and Kafka StatefulSets with PVCs, api, billing, campaigns, Mailpit, insights, documents and web Deployments and Services, the `migrate` Job, an Ingress for `petportal.localtest.me`, a PodDisruptionBudget for web, ConfigMaps and the Secret |
| `k8s/components/seed` | The demo `seed` Job (runs the migrations in an init container first) |
| `k8s/components/local-models` | llm, embed and rerank (llama.cpp, CUDA) and the api settings that point at them |
| `k8s/components/api-scaling` | HorizontalPodAutoscaler (2 to 4) and PodDisruptionBudget for the api |
| `k8s/components/demo` | Public demo mode for the api: `DEMO_MODE`, `TRUST_PROXY`, `JWT_ACCESS_TTL=5m` (shorter than the 10 minute idle lease), the `DEMO_*` limits, and Turnstile keys and the IP salt from the Secret `petportal-demo` |
| `k8s/components/mailpit-ui` | The Mailpit UI behind an Ingress path `/mailpit` with Mailpit's own basic auth (`MP_UI_AUTH` from the Secret `mailpit-ui`) |
| `k8s/components/telemetry` | OpenTelemetry Collector, Tempo, Loki, Prometheus and Grafana (configs from `telemetry/`), and the `OTEL_*` settings for api, billing, campaigns, insights and documents |
| `k8s/overlays/local` | kind: images `:local`, seed, the Mailpit UI at `/mailpit`, ingress-nginx, one web and one gateway replica, `COOKIE_SECURE=false`, dev secrets |
| `k8s/overlays/local-demo` | `local` plus the demo component and a dev `petportal-demo` Secret (no Turnstile) |
| `k8s/overlays/local-telemetry` | `local` plus the telemetry component |
| `k8s/overlays/cluster` | Template for a real cluster: registry images, real secrets, real host |

Every workload runs as a non-root user with a read-only root filesystem, no capabilities and the
`RuntimeDefault` seccomp profile, except Kafka, whose image writes its generated config into the
image filesystem. nginx (web and gateway) runs as uid 101 on port 80 through the pod sysctl
`net.ipv4.ip_unprivileged_port_start=0`.

Probes: api `GET /health`; billing, campaigns, insights and documents `GET /health` for readiness and a TCP check for
liveness, because their `/health` fails while Postgres is down and a restart would not help;
Postgres `pg_isready`; Kafka `kafka-broker-api-versions.sh` for readiness; gateway `GET /healthz`.

## Run on kind

Needs `kind`, `kubectl` (kustomize is built in) and Docker. Tested with kubectl v1.37.2 and kind
v0.33.0 (node image Kubernetes v1.37.0), installed into `~/.local/bin` from the release binaries
after checking their published SHA-256 files:

```sh
curl -fsSLO https://dl.k8s.io/release/v1.37.2/bin/linux/amd64/kubectl
curl -fsSLO https://dl.k8s.io/release/v1.37.2/bin/linux/amd64/kubectl.sha256
echo "$(cat kubectl.sha256)  kubectl" | sha256sum -c
curl -fsSLO https://github.com/kubernetes-sigs/kind/releases/download/v0.33.0/kind-linux-amd64
curl -fsSLO https://github.com/kubernetes-sigs/kind/releases/download/v0.33.0/kind-linux-amd64.sha256sum
sha256sum -c kind-linux-amd64.sha256sum
install -m 0755 kubectl ~/.local/bin/kubectl
install -m 0755 kind-linux-amd64 ~/.local/bin/kind
```

`make kube-up` builds the images and runs these steps; `make kube-down` deletes the cluster.
`KUBE_OVERLAY` picks another overlay, for example
`make kube-up KUBE_OVERLAY=deploy/k8s/overlays/local-demo`. Before applying, `kube-up` deletes
the `migrate` and `seed` Jobs, because a Job's pod template cannot change once created and every
ConfigMap or image change renames what it refers to. So each `kube-up` runs the migrations and
the seed again, which resets the demo data. It also retries `kubectl apply` for up to a minute:
right after the ingress-nginx controller reports ready, its admission webhook can still refuse
connections, which fails the Ingress. By hand:

```sh
kind create cluster --name petportal --config deploy/k8s/overlays/local/kind-cluster.yaml
kind load docker-image --name petportal petportal/api:local petportal/web:local petportal/billing:local petportal/campaigns:local petportal/insights:local petportal/documents:local
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.15.1/deploy/static/provider/kind/deploy.yaml
kubectl -n ingress-nginx wait --for=condition=ready pod -l app.kubernetes.io/component=controller --timeout=300s
kubectl -n petportal delete job migrate seed --ignore-not-found
kubectl apply -k deploy/k8s/overlays/local
kubectl -n petportal wait --for=condition=complete job/migrate job/seed --timeout=600s
```

Open http://petportal.localtest.me:18080 (`localtest.me` resolves to 127.0.0.1; the kind config
maps host port 18080 to the ingress controller). Without the ingress:
`kubectl -n petportal port-forward svc/web 8088:80` and open http://localhost:8088.
Every email the stack sends is in Mailpit at http://petportal.localtest.me:18080/mailpit/
(`operator` / `dev-only-mailpit-password`), or with
`kubectl -n petportal port-forward svc/mailpit 8025:8025` at http://localhost:8025/mailpit/.

Billing and insights build their data from the seed's Kafka events; invoices appear within a
minute of the seed finishing.

Remove everything with `kind delete cluster --name petportal`.

Switching overlays on a running cluster works with `kubectl apply -k` after deleting the two
Jobs. Resources that only the other overlay has (for example the telemetry Deployments) stay
until deleted.

### What a kind run covers

`make kube-up` on WSL2 with Docker, then through the ingress on
http://petportal.localtest.me:18080: the SPA loads, `GET /api/v1/health` returns
`{"status":"ok","db":"ok"}`, `POST /api/v1/auth/login` as `ben.carter@test.com` / `Passw0rd!`
returns a token and `GET /api/v1/me` the vet, `/api/billing/health`, `/api/insights/health` and
`/api/documents/health` report database and Kafka up, and billing invoices appear once billing
has worked through the seed's events (a few minutes). With `local-demo`,
`POST /api/v1/demo/start` hands out a sandbox; with `local`, it answers 403 because demo mode is
off. With `local-telemetry`, Tempo and Loki receive the api's traces and logs, Prometheus
scrapes the collector, and Grafana loads its datasources and dashboard
(`kubectl -n petportal port-forward svc/grafana 3001:3000`).

## Run on another cluster

1. Push the six images to a registry and set their names and tags in
   `k8s/overlays/cluster/kustomization.yaml`.
2. `cp deploy/k8s/overlays/cluster/secrets.env.example deploy/k8s/overlays/cluster/secrets.env`
   and fill in real values. `secrets.env` is git-ignored.
3. Set the Ingress host in the same kustomization. The base Ingress has no `ingressClassName`, so
   the cluster's default class is used; add one the way `overlays/local` does if needed.
4. `kubectl apply -k deploy/k8s/overlays/cluster`.

The cluster overlay does not include the seed; add `../../components/seed` under `components:` for
demo data. The seed truncates every api table, so never add it to a cluster with real data.

For a public demo, add `../../components/demo` (with the seed) under `components:`, then either
`cp deploy/k8s/components/demo/demo-secrets.env.example
deploy/k8s/overlays/cluster/demo-secrets.env`, fill it in (it is git-ignored) and add

```yaml
secretGenerator:
  - name: petportal-demo
    envs: [demo-secrets.env]
```

or create the Secret by hand:
`kubectl -n petportal create secret generic petportal-demo --from-literal=TURNSTILE_SITE_KEY=... --from-literal=TURNSTILE_SECRET=... --from-literal=DEMO_IP_SALT=...`.
Every key is optional; without Turnstile keys the demo start has no challenge. Behind a proxy
that rewrites `X-Forwarded-For`, such as Cloudflare, set `DEMO_TRUST_CF_IP=true` by merging it
into `api-config` the way the demo component does.

Assumptions: a default StorageClass for the two 5 Gi PVCs, cluster DNS at
`kube-dns.kube-system.svc.cluster.local` with the domain `cluster.local`, and the namespace
`petportal`. The gateway resolves web, api, billing, campaigns, insights and documents at request time with its own resolver, which
does not use search domains, so `k8s/base/gateway.env` holds their full names. Changing the namespace
or cluster domain means changing that file.

The `migrate` Job deletes itself an hour after it finishes, so the next `kubectl apply` runs the
migrations again (they are idempotent). Before a new image tag, delete a finished Job that still
exists: `kubectl -n petportal delete job migrate --ignore-not-found`.

## Mail

Campaigns sends every email over SMTP. The base points it at the `mailpit` Service
(`base/campaigns.env`: `Mail__SmtpHost=mailpit`, `Mail__SmtpPort=1025`, `Mail__SmtpSecurity=None`,
`Mail__FromAddress`, `Mail__FromName`), so nothing leaves the cluster and the operator reads every
email in Mailpit's UI:

```sh
kubectl -n petportal port-forward svc/mailpit 8025:8025
```

and open http://localhost:8025 (http://localhost:8025/mailpit/ when the `mailpit-ui` component is
in the overlay). The `local` overlay includes that component, so on kind the UI is also at
http://petportal.localtest.me:18080/mailpit/ with `operator` / `dev-only-mailpit-password`
(`overlays/local/mailpit-ui.dev.env`). To expose it on another cluster, add
`../../components/mailpit-ui` under `components:`, set the Ingress `mailpit` host the way the
cluster overlay does for `web`, and generate the Secret from a git-ignored file:

```yaml
secretGenerator:
  - name: mailpit-ui
    envs: [mailpit-ui.env]
```

with `MP_UI_AUTH=<user>:<password>` (no spaces in the password; several `user:password` pairs are
separated by spaces). The component sets `MP_WEBROOT=mailpit` and moves the probes under it.

| Setting | Where | Default | Meaning |
|---|---|---|---|
| `Mail__SmtpHost` | `base/campaigns.env` | `mailpit` | SMTP server |
| `Mail__SmtpPort` | `base/campaigns.env` | `1025` | its port |
| `Mail__SmtpSecurity` | `base/campaigns.env` | `None` | `None`, `StartTls`, `SslOnConnect` or `Auto` |
| `Mail__FromAddress` | `base/campaigns.env` | `no-reply@petportal.local` | sender address |
| `Mail__FromName` | `base/campaigns.env` | empty | sender name for mail without a clinic |
| `SMTP_USERNAME`, `SMTP_PASSWORD` | Secret `petportal-secrets`, mapped to `Mail__SmtpUsername` and `Mail__SmtpPassword` in `base/campaigns.yaml` | empty | SMTP login, used only when the username is set |
| `MP_UI_AUTH` | Secret `mailpit-ui` (only with the `mailpit-ui` component) | | Mailpit UI login, `user:password` |

Compose uses the same settings under the names `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURITY`,
`SMTP_USERNAME`, `SMTP_PASSWORD`, `MAIL_FROM_ADDRESS` and `MAIL_FROM_NAME`
([`../services/campaigns/README.md#email`](../services/campaigns/README.md#email)).

To send real mail instead, merge the provider into `campaigns-config` in the overlay and put the
SMTP login into the Secret:

```yaml
configMapGenerator:
  - name: campaigns-config
    behavior: merge
    literals:
      - Mail__SmtpHost=smtp.postmarkapp.com
      - Mail__SmtpPort=587
      - Mail__SmtpSecurity=StartTls
      - Mail__FromAddress=no-reply@clinic.example
```

and `SMTP_USERNAME=` / `SMTP_PASSWORD=` in `overlays/cluster/secrets.env`. The service checks the
values when it starts and refuses to start with a message naming the setting that is wrong.

## Secrets

The Secret `petportal-secrets` holds `POSTGRES_PASSWORD`, `JWT_SECRET` (at least 16 characters;
the same value signs and verifies tokens in api, billing, campaigns, insights and documents),
`AI_API_KEY` (optional) and `SMTP_USERNAME` and `SMTP_PASSWORD` (empty for Mailpit; campaigns logs
in to the SMTP server only when a username is set).
The base generates it from `k8s/base/secrets.env.example`, which holds placeholders. Each overlay
replaces it with `secretGenerator` and `behavior: replace`: `overlays/local/secrets.dev.env` holds
the dev values used by compose, `overlays/cluster/secrets.env` is created by hand and never
committed. The generated name carries a content hash, so changing a value rolls the pods that use
it. The connection strings are built in the pod spec from `POSTGRES_USER` in the `db-config`
ConfigMap and the password, so the password must not contain characters that need escaping in a
URL or an Npgsql connection string.

## Scaling

The base runs one api replica. Pushes reach a browser connected to any api instance through the
socket.io Postgres adapter. `components/api-scaling` adds an HPA (2 to 4 replicas, needs
metrics-server), a PDB and `sessionAffinity: ClientIP` on the api Service. The browser client starts
with long polling, which needs every request of a session on the same api pod; the api Service sees
the address of the web pod that proxied the request, not the browser's, so with two web replicas
that is not guaranteed. No checked overlay includes the component; it renders and validates on top
of `overlays/local`. Billing, campaigns and insights run one replica each: all three run schedulers (campaigns' dispatcher also holds an advisory lock, so a second replica would wait) and insights trains
its model in process. Postgres and Kafka are single instances.

## Local models

`components/local-models` adds llm, embed and rerank Deployments and Services with the same
models and flags as compose, and switches the api to `AI_PROVIDER=openai-compatible`. llm and
rerank request `nvidia.com/gpu: 1` each, so the node needs the NVIDIA device plugin and either two
GPUs or GPU time-slicing. The models are read from a 40 Gi PVC named `models`; copy the GGUF files
into it (or patch the volume to a hostPath) before the pods can start. Add it to an overlay:

```yaml
components:
  - ../../components/local-models
```

No checked overlay includes it; it renders and validates on top of `overlays/local` but has not
been run on a cluster.

## Check the manifests

`make kube-check` renders `overlays/local`, `overlays/local-demo` and `overlays/local-telemetry`
and validates them with kubeconform (pinned in the Makefile). Without a local kubectl:
`make kube-check KUBECTL="docker run --rm -v $PWD/deploy:/deploy:ro -w / registry.k8s.io/kubectl:v1.34.1"`.

## Telemetry

`make up TELEMETRY=1` (or `make serve TELEMETRY=1`) adds the `telemetry` profile from
`docker-compose.telemetry.yml`, which mounts the files in `telemetry/`:

| File | What |
|---|---|
| `telemetry/otel-collector.yaml` | Receives OTLP (4317 gRPC, 4318 HTTP), drops client address attributes, sends traces to Tempo, logs to Loki and exposes metrics for Prometheus |
| `telemetry/tempo.yaml`, `telemetry/loki.yaml` | Trace and log storage, 72 hours |
| `telemetry/prometheus.yml` | Scrapes the collector; compose keeps 3 days |
| `telemetry/grafana/` | Datasources and the dashboard in `grafana/dashboards/petportal.json` |

Grafana listens on http://127.0.0.1:7440 (`GRAFANA_PORT`), anonymous read-only. The compose file
sets `OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318`,
`OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf`, `OTEL_RESOURCE_ATTRIBUTES` and `OTEL_SERVICE_NAME`
on api, api-dev, billing, campaigns, insights and documents, so it works the same with `make up`
and `make serve`.

Kubernetes: add `../../components/telemetry` to an overlay (`overlays/local-telemetry` does). The
five workloads keep their data in `emptyDir`, so traces, logs and metrics are lost when a pod
restarts. Grafana has no Ingress; reach it with
`kubectl -n petportal port-forward svc/grafana 3001:3000`. Podman: `TELEMETRY=1 make podman-up`,
see [podman/README.md](podman/README.md).

## Podman

See [podman/README.md](podman/README.md).
