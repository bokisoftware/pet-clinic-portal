# documents

Python 3.12, FastAPI, WeasyPrint, Jinja, pydicom, Pillow, its own Postgres database (`documents`,
ADR 0020).

**Owns** every file: photos, PDFs and DICOM scans attached to a pet or a visit, with previews and
thumbnails rendered on the server and stored next to the original in Postgres; clinic letterheads
and PDF templates; PDF invoices and visit reports. Tables: `files`, `letterheads`, `templates`, the
projections `pets` and `appointments`, and `processed_events`.

**Data it does not own** comes from events and service calls: a Kafka consumer (group `documents`)
projects `petportal.pets` and `petportal.appointments` to decide who may see which file, and the
PDF renderer asks billing (`GET /api/billing/invoices/{id}`) and the api
(`GET /api/v1/internal/appointments/{id}/report-data`) for invoice and visit data with a service
token (`sub` `00000000-0000-4000-8000-00000000a002`). It publishes no events.

**HTTP** under `/api/documents`: pet and appointment files (upload JPEG, PNG, PDF or DICOM up to
25 MB; content, preview, thumbnail, delete), the clinic letterhead and logo, PDF templates with a
preview, `invoices/{id}.pdf` and `appointments/{id}/report.pdf`. `GET /health` and
`GET /api/documents/health` need no auth. OpenAPI docs are served at `/api/documents/docs`.
Who may read or change a clinic's documents is decided in `src/documents/api/access.py`.

**Configuration:** `DATABASE_URL` (default `postgresql+psycopg://pet_portal:pet_portal@db:5432/documents`),
`JWT_SECRET` (required), `KAFKA_BOOTSTRAP_SERVERS` (`kafka:9092`), `KAFKA_ENABLED` (`true`),
`KAFKA_GROUP_ID` (`documents`), `API_BASE_URL` (`http://api:3000`), `BILLING_BASE_URL`
(`http://billing:8080`), `UPSTREAM_TIMEOUT_SECONDS` (`15`), `DATABASE_CONNECT_TIMEOUT_SECONDS`
(`10`), `LOG_LEVEL` (`INFO`).

**Run alone:** `make install` creates the uv venv; `make -C services/documents check` runs ruff,
mypy strict and the tests with Testcontainers (Docker must be running) and fails below 90%
coverage. `make test-unit` skips the integration tests. After changing a route, `make openapi`
rewrites `openapi.json`; then regenerate the web client with `make client` from the repo root.
