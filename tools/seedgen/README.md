# seedgen

Generates the bulk demo data the api seed loads: `backend/src/domain/seed/generated.json`. Pure
Python 3.12 with no runtime dependencies.

It reads the hand-written `backend/src/domain/seed/manifest.json` (fixed clinics, accounts and
the shared password) and adds generated clinics, vets, owners, pets, two years of appointments and
records, and the pool of demo sandboxes (`sandboxes.py`). Output is deterministic for a given
`--seed` (default in `src/seedgen/build.py`). Dates are generated around a fixed anchor day
(`ANCHOR` in `src/seedgen/generate.py`); the seed (`backend/src/domain/seed/data/generated.ts`)
shifts them by the days between that anchor and today, so the demo always looks current.

- `src/seedgen/catalog.py`: names, breeds, conditions, vaccines, lab tests, procedures.
- `src/seedgen/generate.py`: clinics, people, pets, appointments and records.
- `src/seedgen/sandboxes.py`: the demo sandbox clinics.
- `src/seedgen/cli.py`: `--manifest`, `--out`, `--seed`; prints the row counts.

## Run

```sh
make seedgen
```

runs it in a `python:3.12-slim` container and rewrites `generated.json`. Commit the file with the
change; `make seed` (or `make reset`) loads it. Without Docker:

```sh
cd tools/seedgen
PYTHONPATH=src python3 -m seedgen --manifest ../../backend/src/domain/seed/manifest.json \
  --out ../../backend/src/domain/seed/generated.json
```

## Check

`make seedgen-check` runs `check.sh` in the same container: it installs the package with its dev
extras, then `ruff check`, `ruff format --check`, `mypy` (strict) and pytest with at least 90%
coverage. `make coverage` includes it.
