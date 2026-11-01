# Podman

`petportal.yaml` is one pod for `podman kube play`: db, kafka, api, billing, insights, documents (on port 8001, since every container in the pod shares localhost) and web,
plus a Secret and two PersistentVolumeClaims (podman creates them as named volumes
`petportal-pgdata` and `petportal-kafkadata`). The containers share the pod's network, so they
reach each other on 127.0.0.1 and Kafka advertises `127.0.0.1:9092`. Only web is published, on
host port 8088.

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
