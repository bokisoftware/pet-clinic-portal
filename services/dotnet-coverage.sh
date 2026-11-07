#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$1"
solution="$2"
include="${3:-}"
minimum_line_coverage="${MIN_LINE_COVERAGE:-90}"
results_dir="TestResults/coverage"

filter=()
if [ -n "$include" ]; then
  filter=(-- "DataCollectionRunSettings.DataCollectors.DataCollector.Configuration.Include=$include")
fi

rm -rf "$results_dir"
dotnet tool restore >/dev/null
dotnet test "$solution" -m:4 \
  --settings "$here/coverage.runsettings" \
  --collect:"XPlat Code Coverage" \
  --results-directory "$results_dir" \
  "${filter[@]}"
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
