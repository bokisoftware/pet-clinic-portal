# Research for round 5

Vendor claims come from marketing pages and comparison blogs, not independent tests.

## Features common to practice-management systems

Ranked by how widely they appear (ezyVet, Covetrus Pulse, IDEXX Neo, Provet Cloud, Vetspire,
Shepherd, Digitail, PetDesk):

1. Scheduling and online booking (have it)
2. Medical record with SOAP notes and templates
3. Invoicing and payments (billing service)
4. Estimates and treatment plans approved by the owner
5. Reminders and recalls with compliance reporting (reminders exist)
6. Two-way client messaging (this round)
7. Prescriptions and pharmacy, tied to a drug list (medication search this round)
8. Lab integrations with structured results and reference ranges
9. Imaging and attachments (this round)
10. Inventory
11. Consent forms with e-signature
12. Check-in, waitlist, treatment board
13. Reporting dashboards
14. AI scribe: notes to a SOAP draft (refine with AI this round)
15. Discharge instructions and visit summaries for owners (visit report PDF this round)

## Medication data that works offline

| Source | Verdict |
|---|---|
| openFDA animal & veterinary | adverse events only, no product list |
| FDA Green Book | search UI, no current bulk file |
| DailyMed animal SPL zip | 1.2 GB of SPL XML, US public data; species only in free text |
| EMA Union Product Database | exports capped at 500 rows, API needs registration |
| UK VMD Product Information Database | one xlsx (~5,300 current products): name, holder, active substances, target species, distribution category (POM-V, ...), pharmaceutical form, therapeutic group, SPC link. Open Government Licence v3 |

Choice: the UK VMD file
(`https://www.vmd.defra.gov.uk/ProductInformationDatabase/downloads/VMD_ProductInformationDatabase.xlsx`),
converted by `tools/meddata` into a data file the api loads and searches with Postgres. No query
leaves the machine. Attribution: "Contains public sector information licensed under the Open
Government Licence v3.0" (Veterinary Medicines Directorate).

## Imaging

Clinics send DICOM from the modality to a PACS; the practice system stores a link. Referral
reports, outside images and phone photos are attached as JPEG, PNG or PDF. A small app should
accept JPEG, PNG, PDF and `.dcm`, make thumbnails on the server, show images in a lightbox, PDFs
inline, and DICOM through a viewer. Choice: render DICOM to PNG on the server (pydicom with the
file's window settings) so the browser needs no DICOM library; Cornerstone3D (MIT) stays an
option for a full viewer later. dwv is GPL-3.0 and not used.

## Record categories

ezyVet splits the clinical history into health statuses, history, exams, assessments, plans,
medications, operations, diagnostic results, vaccinations and invoices. Our categories: Clinical
notes (visit, note), Preventive care (vaccination), Medications, Diagnostics (lab, imaging),
Procedures, Measurements (weight), Alerts (allergy).

## AI that vendors sell

- Vets: ambient or dictated scribe to SOAP (Shepherd, Covetrus Pulse, Digitail, Provet Cloud,
  Vetspire, IDEXX Neo, PetDesk), record summaries, discharge instructions, treatment suggestions.
- Practice managers: missed charges (care that never reaches an invoice; Shepherd, Instinct,
  IDEXX), lapsed client finders and reminder compliance (PetDesk). Forecasting is rarely sold, so
  it is open ground for the insights service.

## Decisions this research changes

- Phase 8 uses the UK VMD file.
- Phase 9 adds lapsed clients and missed charges (completed visits and medication records with no
  invoice line) next to the briefing.
- Phase 10: AI discharge instructions for the owner in the visit report, and estimates the owner
  approves before the visit.
