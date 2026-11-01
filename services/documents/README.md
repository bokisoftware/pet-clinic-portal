# documents

Python 3.12, FastAPI, WeasyPrint, Jinja, pydicom, Pillow, its own Postgres database (ADR 0020).

**Owns** every file: photos, PDFs and DICOM scans attached to a pet or a visit, with previews
rendered on the server; clinic letterheads and PDF templates; PDF invoices and visit reports.

**Data it does not own** comes from events and service calls: a Kafka consumer projects pets and
appointments to decide who may see which file, and the PDF renderer asks billing and the api for
invoice and visit data with a service token.

**Run alone:** `make -C services/documents check` runs ruff, mypy strict and the tests with
Testcontainers and a coverage minimum. OpenAPI docs are served at `/api/documents/docs`.
