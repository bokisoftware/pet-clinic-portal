# Research behind medication data, imaging and record categories

Vendor claims come from marketing pages and comparison blogs, not independent tests.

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
reports, outside images and phone photos are attached as JPEG, PNG or PDF. Pet Portal accepts JPEG,
PNG, PDF and `.dcm`, makes previews on the server, shows images and PDFs in a viewer, and
renders DICOM to PNG on the server (pydicom with the file's window settings), so the browser needs
no DICOM library. dwv is GPL-3.0 and not used.

## Record categories

ezyVet splits the clinical history into health statuses, history, exams, assessments, plans,
medications, operations, diagnostic results, vaccinations and invoices. Pet Portal's categories:
Clinical notes (visit, note), Preventive care (vaccination), Medications, Diagnostics (lab,
imaging), Procedures, Measurements (weight), Alerts (allergy).

## AI that vendors sell

- Vets: ambient or dictated scribe to SOAP (Shepherd, Covetrus Pulse, Digitail, Provet Cloud,
  Vetspire, IDEXX Neo, PetDesk), record summaries, discharge instructions, treatment suggestions.
- Practice managers: missed charges (care that never reaches an invoice; Shepherd, Instinct,
  IDEXX), lapsed client finders and reminder compliance (PetDesk). Forecasting is rarely sold.

Pet Portal has refined visit notes (prose or SOAP), dictation, history summaries, home-care
instructions, lapsed clients, weekly anomalies and a demand forecast.
