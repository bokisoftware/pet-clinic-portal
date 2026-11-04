#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
minimum_line_coverage="${MIN_LINE_COVERAGE:-90}"
results_dir="TestResults/coverage"

rm -rf "$results_dir"
dotnet tool restore >/dev/null
dotnet test ../services.slnx -m:4 \
  --settings ../coverage.runsettings \
  --collect:"XPlat Code Coverage" \
  --results-directory "$results_dir" \
  -- "DataCollectionRunSettings.DataCollectors.DataCollector.Configuration.Include=[PetPortal.BuildingBlocks.*]*"
dotnet reportgenerator \
  -reports:"$results_dir/**/coverage.cobertura.xml" \
  -targetdir:"$results_dir/report" \
  -reporttypes:"TextSummary;Html" \
  -verbosity:Warning

summary="$results_dir/report/Summary.txt"
grep -E "^\s*(Line|Branch|Method) coverage" "$summary"
line_coverage="$(grep -E "^\s*Line coverage" "$summary" | grep -oE "[0-9]+(\.[0-9]+)?" | head -1)"
echo "Report: $results_dir/report/index.html"
if awk -v actual="$line_coverage" -v minimum="$minimum_line_coverage" 'BEGIN { exit !(actual < minimum) }'; then
  echo "Line coverage $line_coverage% is below $minimum_line_coverage%" >&2
  exit 1
fi
