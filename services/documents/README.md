# documents

Python 3.12, FastAPI, WeasyPrint, Jinja, pydicom, Pillow, its own Postgres database (`documents`).

**Owns** every file: photos, PDFs and DICOM scans attached to a pet or a visit, with previews and
thumbnails rendered on the server and stored next to the original in Postgres; clinic letterheads
and PDF templates; PDF invoices and visit reports. Tables: `files`, `letterheads`, `templates`, the
projections `pets` and `appointments`, and `processed_events`.

**Data it does not own** comes from events and service calls: a Kafka consumer (group `documents`)
projects `petportal.pets` and `petportal.appointments` to decide who may see which file, and the
PDF renderer asks billing (`GET /api/billing/invoices/{id}`) and the api
(`GET /api/v1/internal/appointments/{id}/report-data`) for invoice and visit data with a service
token (`sub` `00000000-0000-4000-8000-00000000a002`). Both answers are parsed into typed models at
the edge (`src/documents/clients/models.py`, built on the generated `petportal_service.contracts`);
an answer that does not fit is a 502, and a record kind documents does not know fails a test. It
publishes no events.

**HTTP** under `/api/documents`: pet and appointment files (upload JPEG, PNG, PDF or DICOM up to
25 MB; content, preview, thumbnail, delete), the clinic letterhead and logo, PDF templates with a
preview, `invoices/{id}.pdf` and `appointments/{id}/report.pdf`. `GET /health` and
`GET /api/documents/health` need no auth. OpenAPI docs are served at `/api/documents/docs`.
The package follows the layout of zhanymkanov/fastapi-best-practices: one package per feature
(`files`, `letterheads`, `templates`, `pdfs`, `safety`), each with `router.py`, `schemas.py` and
`service.py`. Who may read or change a clinic's documents is decided in `dependencies.py`;
`models.py` holds the tables, `repository.py` the queries and their typed rows, and `upstream/`
the clients for billing and the api.

**Limits:** previews decode at most 40 million pixels (JPEGs decode at a reduced scale first); a
larger image or DICOM is stored without a preview. Template intro and closing are Jinja snippets in a
sandbox, at most 2000 characters; templated ones render in a separate process with a 3 second
timeout, a 256 MB memory cap and at most 20000 output characters. Saving a snippet that breaks a
limit with sample data is 400; one that breaks it with real data makes the PDF request 422. Two vets
making different templates the default at the same moment get 409 for the one that loses.

**Demo files:** `python -m documents.demo_seed` stores a few PDFs for the demo's fixed pets so owners
and vets see files in the portal. It reads a plan from stdin, `{"files": [{"appointmentId": "...",
"kind": "lab" | "imaging" | "vaccination"}]}` (`services/documents/demo-files.json`, written by
`tools/seedgen`), asks the api for each visit's report data and renders lab results, an imaging (X-ray)
report or a vaccination certificate with the clinic's letterhead. Each file is attached to its visit,
uploaded by the visit's vet at the end of the visit, and has an id derived from the appointment and the
kind, so running it again skips what is there. A visit the api does not know is skipped; an api that
cannot be reached ends the run with exit code 1. `make seed-documents` runs it in the documents
container of the running stack and retries until the api answers; it prints the created, skipped and
missing counts.

**Configuration:** `DATABASE_URL` (default `postgresql+psycopg://pet_portal:pet_portal@db:5432/documents`),
`JWT_SECRET` (required), `KAFKA_BROKERS` (`kafka:9092`), `KAFKA_ENABLED` (`true`),
`KAFKA_GROUP_ID` (`documents`), `API_BASE_URL` (`http://api:3000`), `BILLING_BASE_URL`
(`http://billing:8080`), `UPSTREAM_TIMEOUT_SECONDS` (`15`), `DATABASE_CONNECT_TIMEOUT_SECONDS`
(`10`), `LOG_LEVEL` (`INFO`), `CLAMAV_HOST` (empty: no malware scan) and `CLAMAV_PORT` (`3310`),
`UPLOAD_SCAN_TIMEOUT_SECONDS` (`20`), `EXPLICIT_MODEL_PATH` (set in the image; empty or missing file: no
image check), `EXPLICIT_THRESHOLD` (`0.85`).

**What an upload goes through** (`documents.safety`, before anything is stored):

1. Size limit and type by file signature, not by name or declared type (JPEG, PNG, PDF, DICOM).
2. ClamAV over the `INSTREAM` protocol. A hit is refused with 422; an unreachable scanner refuses
   the upload with 503 rather than letting it through.
3. PDFs: refused when damaged, password-protected, or carrying JavaScript, launch or submit actions,
   embedded files or XFA forms (`pypdf` plus raw markers).
4. Images: an explicit-content classifier (Falconsai `nsfw_image_detection`, Apache-2.0, the
   quantized ONNX build pinned by commit and checksum in the Dockerfile) run locally with
   onnxruntime. A score of 0.85 or more is refused. Nothing is sent to a third party.
5. Images are rendered to a preview; a file that cannot be rendered is refused.

`POST /internal/scan` (raw bytes, any signed-in caller, not routed by the gateway) runs steps 2 to 4
for the portal's pet and message photos and for the import service's documents
(`UPLOAD_SCAN_URL` in those services; empty turns the call off, as in the unit and e2e stacks).
Demo sessions cannot upload at all: every upload route answers 403, and the record import accepts
only the bundled sample letter, matched by SHA-256.

**Telemetry** is off unless `OTEL_EXPORTER_OTLP_ENDPOINT` is set (OTLP over HTTP, for
example `http://otel-collector:4318`); `OTEL_SERVICE_NAME` defaults to `documents` and
`OTEL_RESOURCE_ATTRIBUTES` is honoured. It traces requests (not `/health`), the httpx calls to the
api and billing, and psycopg queries, exports HTTP and Kafka metrics and the logs with trace ids.
Each Kafka message is handled in a span that is a child of its `traceparent` header.

**Shared code:** auth, errors, logging, the upload limit, database bootstrap, the Kafka consumer
loop and projection, health, telemetry and the generated record and invoice models come from the
`petportal-service` library
(`../libraries/petportal-service`, an editable uv path dependency).

**Image:** built from `services/` so the `petportal-service` library is in the context:
`docker build -t pet-portal-documents:dev -f services/documents/Dockerfile services` (or `make image`).

**Run alone:** `make install` creates the uv venv; `make -C services/documents check` runs ruff,
mypy strict and the tests with Testcontainers (Docker must be running) and fails below 90%
coverage. `make test-unit` skips the integration tests. After changing a route, `make openapi`
rewrites `openapi.json`; `make contract` from the repo root exports it and regenerates the web client.

## Why it is built this way

### A documents service in Python for files, scans and PDFs

- A fifth service, `services/documents`, in Python 3.12 with FastAPI, built like insights (pydantic
  settings, Alembic migrations on start, its own database `documents`, ruff, mypy --strict, pytest
  with Testcontainers, a 90 % coverage gate, no comments).
- Files are stored as `bytea` in its database with a SHA-256, sniffed by content (JPEG, PNG, PDF,
  DICOM), up to 25 MB. Previews (1600 px) and thumbnails (320 px) are made once at upload with
  Pillow; DICOM goes through pydicom with the modality LUT, the file's window centre and width (or
  min-max), MONOCHROME1 inverted and the first frame of multi-frame studies. The browser never needs
  a DICOM library.
- PDFs are HTML and CSS rendered by WeasyPrint from Jinja templates in the service. What a clinic
  edits is data, not markup: a letterhead (name, address lines, contacts, accent colour, footer,
  logo) and templates per kind (visit report, invoice) with an intro, a closing and the sections to
  include. Intro and closing are Jinja rendered in a `SandboxedEnvironment` with five placeholders
  (`pet`, `owner`, `vet`, `clinic`, `date`); the output is escaped, so a template cannot inject
  markup. One default per clinic and kind, enforced by a partial unique index; built-in templates
  apply until a clinic saves its own.
- Tenancy without reading other databases: the service projects `petportal.pets` (new events
  from a trigger on `pets`) and `petportal.appointments` into its own tables, idempotent on the
  envelope id and ordered by event time. For PDFs it calls billing (`GET /api/billing/invoices/{id}`)
  and a new api endpoint (`GET /api/v1/internal/appointments/{id}/report-data`) with a service token
  (`role: service`, `sub` `...a002`); the api accepts nothing but service tokens on `/internal`.
  Access is then decided on the returned owner and clinic.

What follows from it:

- One more image (about 500 MB because of Pango and fonts) and one more database.
- Files in Postgres keep backups and tenancy simple; the 25 MB limit bounds the database's
  growth.
- In the Podman pod every container shares localhost, so documents listens on 8001 there; the web
  image takes `DOCUMENTS_PORT`.
