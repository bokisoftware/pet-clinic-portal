# 0018. Kubernetes manifests and a Podman pod beside Compose

Date: 2026-10-31

## Status

Accepted.

## Context

Compose stays the development and tailnet runtime, but the platform should also run on a real
cluster and without Docker.

## Decision

- `deploy/k8s`: a kustomize base (namespace, Postgres and Kafka StatefulSets, api, web, billing,
  campaigns, insights, documents and Mailpit Deployments with probes, non-root and read-only root
  filesystems, a migrate Job, an Ingress), components for the seed, the
  local models (GPU requests), api scaling, demo mode, telemetry and the Mailpit UI, and the
  overlays `local`, `local-demo` and `local-telemetry` for kind and `cluster` for a registry-backed
  cluster.
- The api runs one replica by default. The opt-in `api-scaling` component adds an HPA (two to four
  replicas) and a PodDisruptionBudget; the replicas share their sockets through the Postgres adapter
  (ADR 0024).
- `deploy/podman`: the same images as one pod for `podman kube play`, because kube play has no
  Services; the containers talk over the pod's localhost.
- Both paths were verified end to end when they were added: on kind (login, appointments, invoices
  arriving through Kafka, insights health through the Ingress) and on Podman 5.8. `make kube-up` and
  `make podman-up` start them.

## Consequences

- The gateway in Kubernetes resolves the web app, the api and the services through the cluster
  DNS with full service names, set in `gateway.env` (ADR 0029).
- The manifests are validated with kubeconform (`make kube-check`).
