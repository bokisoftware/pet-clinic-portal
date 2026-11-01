#!/bin/sh
set -eu

here=$(cd "$(dirname "$0")" && pwd)
podman=${PODMAN:-podman}
network=${PODMAN_NETWORK:-petportal}

on() { [ "$1" = "1" ] || [ "$1" = "true" ]; }

set -- --replace
if on "${DEMO:-0}"; then
  set -- "$@" --configmap "$here/demo.yaml"
fi
if on "${TELEMETRY:-0}"; then
  $podman network exists "$network" || $podman network create "$network"
  rendered=$(mktemp)
  trap 'rm -f "$rendered"' EXIT
  sed "s|__TELEMETRY_DIR__|$(cd "$here/../telemetry" && pwd)|g" "$here/telemetry.yaml" > "$rendered"
  $podman kube play --replace --network "$network" "$rendered"
  set -- "$@" --network "$network" --configmap "$here/telemetry-env.yaml"
fi

$podman kube play "$@" "$here/petportal.yaml"

i=0
until $podman exec petportal-db pg_isready -h 127.0.0.1 -U pet_portal -d pet_portal >/dev/null 2>&1; do
  i=$((i + 1))
  [ "$i" -gt 60 ] && echo "postgres did not become ready" && exit 1
  sleep 2
done

$podman exec petportal-api node dist/domain/migrate.js

if [ "${SEED:-1}" = "1" ]; then
  $podman exec -e NODE_ENV=development petportal-api node dist/domain/seed/index.js
fi

i=0
until $podman exec petportal-api wget -qO- http://127.0.0.1:3000/health >/dev/null 2>&1; do
  i=$((i + 1))
  [ "$i" -gt 60 ] && echo "api did not become healthy" && exit 1
  sleep 2
done

echo "web: http://localhost:8088"
if on "${TELEMETRY:-0}"; then
  echo "grafana: http://127.0.0.1:3001"
fi
