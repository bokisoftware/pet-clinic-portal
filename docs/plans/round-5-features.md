# Round 5: messaging, documents, more AI, richer records

Branch `round-5-features`. Every phase ends with its checks green and a commit. Same rules as
before: no comments, MUI everywhere, one component per folder, local models only, every page
checked at 390 px and on a desktop, README and ADRs updated as we go.

## Research plan

Done first, in parallel with phase 1, by a research pass over vendor sites and open data portals.

1. Features common to practice-management systems (ezyVet, Covetrus Pulse, IDEXX Neo, Provet Cloud,
   Vetspire, Shepherd, Digitail, PetDesk): a ranked list, and which ones a demo can carry cheaply.
2. Open veterinary medication data: openFDA animal & veterinary, FDA Green Book, DailyMed animal
   labels, EMA Union Product Database, UK VMD. What can be bulk-downloaded and searched offline
   (a search must not send anything to a third party at runtime), licence, fields.
3. Imaging in vet systems: DICOM vs image/PDF attachments, PACS, what a small app should support,
   an open-source browser viewer.
4. How the medical record is split into categories.
5. AI features vendors sell to practice managers and vets.

Findings go into `docs/research/round-5.md` and adjust the phases below.

## The new service: `documents` (Python 3.12, FastAPI)

Owns every file: uploaded scans and documents, PDF invoices, PDF visit reports, and the clinic's
letterhead and PDF templates. Python because HTML/CSS templates rendered by WeasyPrint with Jinja
are the only option that lets a clinic edit its own templates, and pydicom reads X-rays. Own
database `documents`, same JWT, Kafka consumer for a pet and appointment projection (tenancy
checks without reading another database), service token to fetch invoice and visit data.
Messaging stays in the Node api, which already owns realtime (socket.io) and notifications.

## Phase 1: one person, two roles

- `users.is_admin` for vets. A session has one active role; `POST /auth/role` re-issues the tokens
  for the other role the account holds. The refresh token carries the active role. Billing and
  insights keep reading a single `role` claim, unchanged.
- The admin login accepts a vet who is also an admin; the clinic login accepts the same person as
  a vet. The shell's account menu switches between the clinic and the admin console.
- Admin console: an Administrators page (grant to a vet by email, revoke; never the last admin).
- Seed: Ana Novak is also an admin.

## Phase 2: time zones and formats per person

- `users.preferences` (time zone, date format, 12/24 h). Default: the clinic's time zone for
  staff, the browser's for owners, the browser's locale for formats.
- Every date and time in the UI goes through one formatter that reads the preferences. Owners in
  another time zone than their clinic see their own time, with the clinic time when it differs.
- Account/profile settings get a Regional section. Vets also see free slots starting within the
  hour (staff bookings have no lead time).

## Phase 3: records in categories

- New record kinds: `lab`, `imaging`, `procedure`, `allergy` (event schema and all consumers
  updated). Categories: Clinical notes, Preventive care, Medications, Diagnostics, Procedures,
  Measurements, Alerts.
- Patient records tab grouped by category with counts, collapsible groups, a category filter,
  and allergies shown as an alert in the patient header.

## Phase 4: refine notes with AI

- `POST /ai/refine-note`: the vet's quick notes become clean clinical prose (SOAP when it fits),
  nothing invented, using the patient's species and age. The record form and visit notes get
  "Refine with AI": original and refined side by side, edit, then accept or keep the original.

## Phase 5: messaging

- api: conversations (clinic, owner, optional pet, subject, open/closed, assignee), messages,
  read markers; realtime over socket.io; a notification for the other side; unread counts.
- Owner portal: Messages (list + thread, new message about a pet). Clinic portal: Inbox (shared
  by the clinic's vets, filters open/closed/mine/unread, split view on desktop, full page on a
  phone), "Draft reply with AI" from the thread and the pet's records.
- Events `petportal.message.sent.v1` for the documents and insights side later (counts only).

## Phase 6: documents service and attachments

- Service skeleton like insights: settings, migrations, Kafka consumer (appointments, records,
  pets), JWT auth, health, OpenAPI, Dockerfile, compose, tests with Testcontainers, mypy strict,
  ruff, coverage gate.
- api emits `petportal.pet.{created,updated}.v1` so new pets are known before their first visit.
- Attachments: upload images, PDFs and DICOM to a pet, optionally tied to an appointment; size and
  type limits; thumbnails (Pillow; DICOM through pydicom with windowing); download; delete by staff.
  Owners see the files of their pets.
- UI: Files tab on the patient page and a Files section on the appointment page; a viewer dialog
  with zoom for images and rendered DICOM; owner pet page shows them read-only.

## Phase 7: PDFs and letterheads

- Templates per clinic: letterhead (logo, name line, address, contacts, accent colour, footer),
  kind (invoice, visit report), sections to include, intro and closing text with placeholders,
  default per kind. Rendered with Jinja + WeasyPrint.
- `GET /documents/invoices/{id}.pdf` (owner of the invoice, clinic staff) and
  `GET /documents/appointments/{id}/report.pdf` (visit report: patient, owner, vet, reason, visit
  notes, records of the visit, next steps).
- Clinic settings: a Documents section with the letterhead form, template list and a live preview.
  Download buttons on invoices (owner and vet) and on completed appointments.

## Phase 8: medication search

- A local index of veterinary drug products built from the open dataset the research recommends
  (`tools/meddata`, Python), loaded by a migration-style import, searched with Postgres full text
  and trigram. `GET /medications?q=` for staff. The medication record form autocompletes from it.

## Phase 9: AI for administrators

- insights: client retention (lapsed clients, overdue vaccinations, visit frequency) and anomaly
  detection on weekly bookings, no-shows and revenue per clinic.
- A weekly briefing per clinic and across clinics, written by the local model from those numbers
  only, each claim tied to the metric it came from; shown on the admin clinic page and a new admin
  overview.

## Phase 10: from the research

- One or two more features the research ranks high and a demo can carry (decided after research).

## Phase 11: platform and proof

- Compose, `make serve`, Kubernetes and Podman manifests include `documents`; contracts updated.
- Tests in every package, coverage gates kept; new e2e specs per feature; UI tour; README, ADRs.
