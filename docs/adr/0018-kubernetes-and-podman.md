# 0018. Kubernetes manifests and a Podman pod beside Compose

Date: 2026-10-31

## Status

Accepted.

## Context

Compose stays the development and tailnet runtime, but the platform should also run on a real
cluster and without Docker.

## Decision

- `deploy/k8s`: a kustomize base (namespace, Postgres and Kafka StatefulSets, api, web, billing and
  insights Deployments with probes, non-root and read-only root filesystems, a migrate Job, an
  Ingress), components for the seed, the local models (GPU requests) and api scaling, and two
  overlays: `local` for kind and `cluster` for a registry-backed cluster.
- The api runs one replica by default; socket.io has no cross-instance adapter yet, so the HPA is
  an opt-in component.
- `deploy/podman`: the same images as one pod for `podman kube play`, because kube play has no
  Services; the containers talk over the pod's localhost.
- Both paths were verified end to end: on kind (login, appointments, invoices arriving through
  Kafka, insights health through the Ingress) and on Podman 5.8.

## Consequences

- nginx in Kubernetes resolves billing and insights through the cluster DNS with full service
  names, set in `web.env`.
- The manifests are validated with kubeconform (`make kube-check`).
