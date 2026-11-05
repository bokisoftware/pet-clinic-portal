# meddata

Builds the medication list the api seeds and serves for medication pickers:
`services/portal/src/domain/seed/medications.json`. Python 3.12 with `openpyxl`.

It downloads the UK Veterinary Medicines Directorate Product Information Database workbook
(`SOURCE_URL` in `src/meddata/convert.py`), reads the `CurrentAuthorisedProducts` sheet and writes
one entry per product: id, name, holder, active substances, target species, category, form,
therapeutic group, whether it is controlled and the SPC link. The file carries the Open Government
Licence attribution and the source URL.

## Run

```sh
make meddata
```

runs it in a `python:3.12-slim` container and rewrites `medications.json`; `make seed` loads it.
Without Docker, or with a workbook already on disk:

```sh
cd tools/meddata
pip install -e .
python3 -m meddata --out ../../services/portal/src/domain/seed/medications.json [--source VMD.xlsx]
```

It prints the number of products.

## Check

`make meddata-check` runs `check.sh` in the same container: it installs the package with its dev
extras, then `ruff check`, `ruff format --check`, `mypy` (strict) and pytest with at least 95%
coverage. The tests use a small workbook built in the test, not the download. `make coverage`
includes it.
