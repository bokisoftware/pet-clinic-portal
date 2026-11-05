#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
redocly join \
  portal/openapi.json \
  billing/openapi.json \
  campaigns/openapi.json \
  insights/openapi.json \
  documents/openapi.json \
  --without-x-tag-groups \
  -o gateway/openapi.json
