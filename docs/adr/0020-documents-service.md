# 0020. A documents service in Python for files, scans and PDFs

Date: 2026-11-01

## Status

Accepted.

## Context

Clinics attach photos, referral letters and X-rays to a patient, and want invoices and visit
reports as PDFs on their own letterhead, with wording they can change. These are file-shaped
concerns with heavy native dependencies (a layout engine for PDFs, a DICOM reader), and the PDFs
need data owned by two other services: invoices live in billing, visits in the api.

## Decision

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

## Consequences

- One more image (about 500 MB because of Pango and fonts) and one more database.
- Files in Postgres keep backups and tenancy simple; object storage would be the next step for
  large volumes.
- In the Podman pod every container shares localhost, so documents listens on 8001 there; the web
  image takes `DOCUMENTS_PORT`.
