#!/bin/sh

set -u
flag=$(mktemp)
trap 'rm -f "$flag"' EXIT

fail() {
  hits=$(cat)
  if [ -n "$hits" ]; then
    echo "AUDIT FAIL: $1"
    echo "$hits" | sed 's/^/  /'
    echo 1 > "$flag"
  fi
}

exists() { [ -d "$1" ]; }

scan() {
  dir=$1; ext=$2; pattern=$3
  find "$dir" -type f -path '*/node_modules/*' -prune -o -type f -print 2>/dev/null \
    | grep -E "$ext" | sort | while read -r f; do grep -nE "$pattern" "$f" | sed "s|^|$f:|"; done
}

if exists frontend/src; then
  scan frontend/src '\.tsx$' '[^A-Za-z0-9_]sx=' | fail 'sx= in a .tsx file (18.3: styles go in the component CSS file)'
  scan frontend/src '\.tsx$' '[^A-Za-z0-9_]style=\{' | fail 'style= in a .tsx file (18.3: no inline styles)'
  scan frontend/src '\.tsx?$' '[^A-Za-z0-9_.]fetch\(' | grep -v '^frontend/src/api/' | fail 'fetch( outside frontend/src/api/ (18.4)'
fi

if exists backend/src; then
  scan backend/src '\.ts$' 'process\.env' | grep -v '^backend/src/common/config.ts:' | fail 'process.env outside common/config.ts (13)'
  scan backend/src '\.ts$' 'console\.(log|error|warn|info|debug)\(' | fail 'console.* in backend/src (17: use the logger)'
  scan backend/src '\.ts$' ':[[:space:]]*any([^A-Za-z0-9_]|$)|[^A-Za-z0-9_]as any([^A-Za-z0-9_]|$)|as unknown as' | grep -vE ':[0-9]+:[[:space:]]*(//|/?\*)' | fail 'any / as unknown as in backend/src (17)'
  scan backend/src '\.ts$' 'AllClinics\(' | grep -vE '^backend/src/(jobs|domain/repositories)/' | grep -vE '^backend/src/[^:]*\.test\.ts:' | fail 'AllClinics( outside jobs/ and domain/repositories/ (12.6)'
  if exists backend/src/schemas; then
    scan backend/src/schemas '\.ts$' 'clinicId:[[:space:]]*Type\.' | fail 'clinicId in a request schema must be AdminClinicId or AdminArticleClinicId (8, 22.9)'
  fi
fi

for dir in backend/src backend/test frontend/src e2e/tests e2e/fixtures; do
  exists "$dir" || continue
  scan "$dir" '\.tsx?$' '\.(only|skip)\(' | fail "$dir: .only( / .skip( in a test (22.9)"
done

for dir in backend/src backend/test frontend/src e2e/tests e2e/fixtures scripts; do
  exists "$dir" || continue
  scan "$dir" '\.(ts|tsx|mjs|js|css|sql|md|json)$' '(^|[^A-Za-z0-9_])(TODO|FIXME)([^A-Za-z0-9_]|$)' | grep -v '^scripts/audit.sh:' | fail "$dir: TODO/FIXME in code (17: use docs/PROGRESS.md Known gaps)"
done

for dir in e2e/tests e2e/fixtures; do
  exists "$dir" || continue
  scan "$dir" '\.ts$' 'waitForTimeout\(' | fail "$dir: waitForTimeout( in e2e (14)"
done

lines() {
  file=$1; pattern=$2
  [ -f "$file" ] && grep -nE "$pattern" "$file" | sed "s|^|$file:|"
}

{
  for f in scripts/*.sh; do lines "$f" '^[[:space:]]*#' | grep -v "^$f:1:#!"; done
  for f in backend/Dockerfile frontend/Dockerfile e2e/Dockerfile; do lines "$f" '^[[:space:]]*#' | grep -v ':# syntax='; done
  for f in docker-compose*.yml .github/dependabot.yml .github/workflows/*.yml; do lines "$f" '(^|[[:space:]])#'; done
  for f in services/billing/src/Billing.Api/Dockerfile services/campaigns/src/Campaigns.Api/Dockerfile services/insights/Dockerfile services/documents/Dockerfile; do lines "$f" '^[[:space:]]*#' | grep -v ':# syntax='; done
  for f in deploy/podman/*.sh; do lines "$f" '^[[:space:]]*#' | grep -v "^$f:1:#!"; done
  find deploy contracts -name '*.yaml' -o -name '*.yml' -o -name '*.env' -o -name '*.example' | while read -r f; do lines "$f" '(^|[[:space:]])#'; done
  for f in Makefile .env.example backend/.env.example frontend/nginx.conf; do lines "$f" '^[[:space:]]*#'; done
  for f in backend/src/domain/migrations/*.sql; do lines "$f" '^[[:space:]]*--' | grep -v 'statement-breakpoint'; done
  lines frontend/index.html '<!--'
} | fail 'comment outside TS/CSS (TS and CSS comments are caught by eslint and stylelint)'

if [ -s "$flag" ]; then
  exit 1
fi
echo "audit: clean"
exit 0
