# seedgen

Generates the bulk demo data the api seed loads, `services/portal/src/domain/seed/generated.json`, and the
demo plans of three services: campaigns (`services/campaigns/demo-campaigns.json`), billing
(`services/billing/demo-billing.json`, the visits whose invoices stay issued and unpaid) and
documents (`services/documents/demo-files.json`, the visits rendered into lab results, X-ray
reports and vaccination certificates). Pure Python 3.12 with no runtime dependencies.

It reads the hand-written `services/portal/src/domain/seed/manifest.json` (fixed clinics, accounts and
the shared password) and sizes each of the four showcase clinics for one person's view: two vets,
14 pets of about eight owners, a year of history with two to four visits per pet (plus follow-ups),
a visit for every vet on each of the seven days from the anchor and one or two a day around it, a
few records per visit, one dog whose last weight jumps 12% (the weight anomaly), one lapsed owner
last seen 13 to 21 months ago (retention), owner conversations with 2 to 4 messages, saved
assistant chats for two owners and three campaigns. The fixed accounts' pets (`fixed.py`) get a
scripted history instead: two to four visits with a lab or X-ray result, one open invoice, one or
two files, a thread and a saved chat. Each of the 10 demo sandboxes (`sandboxes.py`) has 13 pets,
and Susan Davis's Biscuit and Miso are scripted the same way. Output is deterministic for a given `--seed` (default in
`src/seedgen/build.py`). Appointment and record dates are generated around a fixed anchor day
(`ANCHOR` in `src/seedgen/generate.py`); the seed (`services/portal/src/domain/seed/data/generated.ts`)
shifts them by whole weeks for the showcase clinics and by days for the sandboxes, so the demo
always looks current, and turns bookings that have passed by then into completed visits or
no-shows. Conversations and chats are given in minutes before the seed runs, and the seed builds the
notifications (a recent handful per person) from the shifted rows (`data/extras.ts`).

People have plain American names only (`FIRST_NAMES`, `LAST_NAMES`, `VET_FIRST_NAMES`,
`VET_LAST_NAMES` in `catalog.py`); generated names never repeat a fixed account's name.

- `src/seedgen/catalog.py`: names, breeds, conditions, vaccines, lab tests, procedures.
- `src/seedgen/content.py`: conversation, assistant chat and campaign templates.
- `src/seedgen/generate.py`: clinics, people, pets, appointments and records.
- `src/seedgen/fixed.py`: the scripted visits of the fixed accounts' pets and of Susan Davis's pets.
- `src/seedgen/extras.py`: conversations, chats and the campaign plan.
- `src/seedgen/people.py` and `src/seedgen/sandboxes.py`: the demo sandbox clinics and their cast.
- `src/seedgen/cli.py`: `--manifest`, `--out`, `--campaigns-out`, `--billing-out`,
  `--documents-out`, `--seed`; prints the row counts.

## Run

```sh
make seedgen
```

runs it in a `python:3.12-slim` container and rewrites `generated.json` and the three plans;
`make format` then formats `generated.json` with prettier. Commit all four with the change;
`make seed` (or `make reset`) loads the first, `make seed-campaigns` and `make seed-documents` the
campaigns and documents plans, and billing reads its plan from `/app/demo-billing.json` in its image
(`Billing__DemoPlanPath`). Without Docker:

```sh
cd tools/seedgen
PYTHONPATH=src python3 -m seedgen --manifest ../../services/portal/src/domain/seed/manifest.json \
  --out ../../services/portal/src/domain/seed/generated.json \
  --campaigns-out ../../services/campaigns/demo-campaigns.json \
  --billing-out ../../services/billing/demo-billing.json \
  --documents-out ../../services/documents/demo-files.json
```

## Check

`make seedgen-check` runs `check.sh` in the same container: it installs the package with its dev
extras, then `ruff check`, `ruff format --check`, `mypy` (strict) and pytest with at least 90%
coverage. `make coverage` includes it.
