#!/bin/sh
set -eu

here=$(cd "$(dirname "$0")" && pwd)
podman=${PODMAN:-podman}

if [ "${1:-}" = "--volumes" ]; then
  $podman kube down --force "$here/petportal.yaml"
else
  $podman kube down "$here/petportal.yaml"
fi
