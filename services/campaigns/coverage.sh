#!/usr/bin/env bash
exec "$(dirname "$0")/../dotnet-coverage.sh" "$(dirname "$0")" Campaigns.slnx
