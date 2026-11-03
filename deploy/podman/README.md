# Podman

`petportal.yaml` is one pod for `podman kube play`: db, kafka, api, billing, campaigns (on port 8082) with Mailpit, insights, documents (on port 8001, since every container in the pod shares localhost) and web,
plus a Secret and two PersistentVolumeClaims (podman creates them as named volumes
`petportal-pgdata` and `petportal-kafkadata`). The containers share the pod's network, so they
reach each other on 127.0.0.1 and Kafka advertises `127.0.0.1:9092`. Web is published on host
port 8088 and the Mailpit UI, which catches every email campaigns sends, on 127.0.0.1:8025 only.

`podman kube play` has no Services or StatefulSets, so the manifests under `../k8s` do not run
on Podman as they are. This file is written for Podman instead.

## Run

Build the images with Podman first (`make podman-images`, see [../README.md](../README.md)), then:

```sh
sh deploy/podman/up.sh   # or: make podman-up
```

`up.sh` plays the pod (`--replace`), waits for Postgres, runs the migrations and the seed inside
the api container (`NODE_ENV=development` for the seed only) and waits for the api. Open
http://localhost:8088 and sign in as `ana.novak@test.com` / `Passw0rd!`. Billing invoices
appear within a minute, after the seed's events pass through Kafka.

- `SEED=0 sh deploy/podman/up.sh` skips the seed.
- `sh deploy/podman/down.sh` (`make podman-down`) removes the pod and keeps the volumes.
- `sh deploy/podman/down.sh --volumes` also removes the volumes.
- `PODMAN="sudo podman"` runs either script with rootful Podman.

## Demo mode and telemetry

- `DEMO=1 sh deploy/podman/up.sh` (or `make podman-up DEMO=1`) adds `--configmap demo.yaml`.
  The api reads the ConfigMap `petportal-demo` through an optional `envFrom`: `DEMO_MODE`,
  `TRUST_PROXY`, `JWT_ACCESS_TTL=15m` (shorter than the 120 minute lease) and the `DEMO_*`
  limits. Turnstile keys and `DEMO_IP_SALT` come from the Secret `petportal-demo-secrets` in
  `petportal.yaml`; its Turnstile keys are empty, so the demo start has no challenge until you
  fill them in.
- `TELEMETRY=1 sh deploy/podman/up.sh` creates the network `petportal` (`PODMAN_NETWORK`), plays
  `telemetry.yaml` on it (one pod each for otel-collector, Tempo, Loki, Prometheus and Grafana,
  with the files in `../telemetry` mounted by `hostPath`; `up.sh` writes the absolute path into a
  temporary copy), then plays the app pod on the same network with `--configmap
  telemetry-env.yaml`, which points api, billing, insights and documents at
  `http://otel-collector:4318`. Grafana is published on http://127.0.0.1:3001. The telemetry pods
  are separate because Tempo and the collector both listen on 4317. Their data is in `emptyDir`
  and goes with the pods. `down.sh` removes them too.

Podman is not installed on the machine this was written on, so neither path has been run. They
rely on `podman kube play` honouring `optional` on `envFrom` ConfigMaps, on pod names resolving
through the network's DNS, and, on SELinux hosts, on the `hostPath` files being readable by the
containers (relabel `deploy/telemetry` with `chcon -Rt container_file_t` if they are not).

The secret values in `petportal.yaml` are the dev values compose uses. Change them before running
this anywhere else; the connection strings in the same Secret repeat the Postgres password.

The api runs with `AI_PROVIDER=fake`. The local models are not part of the pod; insights points
at `http://127.0.0.1:8180/v1`, which nothing serves here.

## Compose under Podman

`podman compose` hands the compose files to `podman-compose` when docker-compose is not
installed. With podman-compose 1.6.0, `podman compose config` accepts the compose files, but the
merged result of `docker-compose.yml` with `docker-compose.dev.yml` differs from Docker
Compose in two places:

- web `ports: !override` keeps the literal `${WEB_DEV_PORT:-5173}:5173`; the variable is not
  interpolated.
- web `healthcheck.test` is the base test and the dev test concatenated into one list instead of
  the dev test replacing the base one.

Only `config` was run; the compose stack itself was not started under Podman. With docker-compose
installed, `podman compose` uses it instead of podman-compose; that path was not tested. The pod
in this folder does not use the compose files.
