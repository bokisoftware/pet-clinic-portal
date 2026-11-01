#!/bin/sh
set -eu

here=$(cd "$(dirname "$0")" && pwd)
podman=${PODMAN:-podman}

force=
if [ "${1:-}" = "--volumes" ]; then
  force=--force
fi

$podman kube down $force "$here/petportal.yaml"

for pod in otel-collector tempo loki prometheus grafana; do
  if $podman pod exists "$pod"; then
    $podman pod rm -f "$pod"
  fi
done
