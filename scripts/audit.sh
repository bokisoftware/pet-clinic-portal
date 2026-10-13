#!/bin/sh
# Mechanical rule checks from PET_PORTAL_ARCHITECTURE.md section 22.9.
# Runs inside the `tools` container (node:24-alpine, busybox grep: no --include, no \b).
# Exits non-zero on any hit and prints file:line for each.

set -u
# `fail` runs inside pipelines (subshells), so the failure flag is a file, not a variable.
flag=$(mktemp)
trap 'rm -f "$flag"' EXIT

fail() {
  # $1 = rule description, stdin = grep output (file:line:content)
  hits=$(cat)
  if [ -n "$hits" ]; then
    echo "AUDIT FAIL: $1"
    echo "$hits" | sed 's/^/  /'
    echo 1 > "$flag"
  fi
}

exists() { [ -d "$1" ]; }

# scan DIR EXT_REGEX PATTERN → grep -nE over files whose name matches EXT_REGEX (e.g. '\.tsx?$')
scan() {
  dir=$1; ext=$2; pattern=$3
  find "$dir" -type f -path '*/node_modules/*' -prune -o -type f -print 2>/dev/null \
    | grep -E "$ext" | sort | while read -r f; do grep -nE "$pattern" "$f" | sed "s|^|$f:|"; done
}

# --- frontend ----------------------------------------------------------------
if exists frontend/src; then
  scan frontend/src '\.tsx$' '[^A-Za-z0-9_]sx=' | fail 'sx= in a .tsx file (18.3: styles go in the component CSS file)'
  scan frontend/src '\.tsx$' '[^A-Za-z0-9_]style=\{' | fail 'style= in a .tsx file (18.3: no inline styles)'
  scan frontend/src '\.tsx?$' '[^A-Za-z0-9_.]fetch\(' | grep -v '^frontend/src/api/' | fail 'fetch( outside frontend/src/api/ (18.4)'
fi

# --- backend -----------------------------------------------------------------
if exists backend/src; then
  scan backend/src '\.ts$' 'process\.env' | grep -v '^backend/src/common/config.ts:' | fail 'process.env outside common/config.ts (13)'
  scan backend/src '\.ts$' 'console\.(log|error|warn|info|debug)\(' | fail 'console.* in backend/src (17: use the logger)'
  scan backend/src '\.ts$' ':[[:space:]]*any([^A-Za-z0-9_]|$)|[^A-Za-z0-9_]as any([^A-Za-z0-9_]|$)|as unknown as' | grep -vE ':[0-9]+:[[:space:]]*(//|/?\*)' | fail 'any / as unknown as in backend/src (17)'
  scan backend/src '\.ts$' 'AllClinics\(' | grep -vE '^backend/src/(jobs|domain/repositories)/' | grep -vE '^backend/src/[^:]*\.test\.ts:' | fail 'AllClinics( outside jobs/ and domain/repositories/ (12.6)'
  if exists backend/src/schemas; then
    # Request schemas: `// admin-only` on the same line. Response schemas: `// response` on the same line.
    scan backend/src/schemas '\.ts$' '(^|[^A-Za-z0-9_])clinicId([^A-Za-z0-9_]|$)' | grep -v '// admin-only' | grep -v '// response' | grep -vE ':[0-9]+:[[:space:]]*//' | fail 'clinicId in a request schema without a trailing `// admin-only` comment (8, 22.9)'
  fi
fi

# --- tests, everywhere -------------------------------------------------------
for dir in backend/src backend/test frontend/src e2e/tests e2e/fixtures; do
  exists "$dir" || continue
  scan "$dir" '\.tsx?$' '\.(only|skip)\(' | fail "$dir: .only( / .skip( in a test (22.9)"
done

# --- TODO / FIXME ------------------------------------------------------------
for dir in backend/src backend/test frontend/src e2e/tests e2e/fixtures scripts; do
  exists "$dir" || continue
  scan "$dir" '\.(ts|tsx|mjs|js|css|sql|md|json)$' '(^|[^A-Za-z0-9_])(TODO|FIXME)([^A-Za-z0-9_]|$)' | grep -v '^scripts/audit.sh:' | fail "$dir: TODO/FIXME in code (17: use docs/PROGRESS.md Known gaps)"
done

# --- e2e ---------------------------------------------------------------------
for dir in e2e/tests e2e/fixtures; do
  exists "$dir" || continue
  scan "$dir" '\.ts$' 'waitForTimeout\(' | fail "$dir: waitForTimeout( in e2e (14)"
done

if [ -s "$flag" ]; then
  exit 1
fi
echo "audit: clean"
exit 0
