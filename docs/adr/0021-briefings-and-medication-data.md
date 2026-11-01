# 0021. Grounded admin briefings and an offline medication index

Date: 2026-11-01

## Status

Accepted.

## Context

Administrators want a short weekly read of each clinic, and vets want to pick medications from a
real list. A local language model can invent numbers, and medication lookups must not send what a
vet types to a third party.

## Decision

- The api collects facts for a clinic: invoiced revenue and drafts from billing, lapsed clients
  and last week's unusual numbers from insights, no-show rates from its own data. Each fact has an
  id. The model writes a headline and three to five points as JSON, and every point lists the ids
  of the facts it uses; points without a known id are dropped. When the model fails or nothing is
  left, a rule-based briefing built from the same facts is shown, marked as written by rules.
- A briefing is cached for the day only when every source answered.
- Insights computes lapsed clients (seen one to two years ago, nothing booked) and weekly anomalies
  (last full week against the 12 before it, median and scaled MAD, |z| ≥ 2.5).
- Medications come from the UK VMD Product Information Database (Open Government Licence v3.0),
  converted by `tools/meddata` into a committed JSON file and loaded into Postgres as reference
  data when it changes. Search is trigram matching on name and active substances, with products
  for the pet's species first.

## Consequences

- Briefings are only as good as the facts; the seed had to become realistic (spread future
  bookings, some lapsed clients) for them to read sensibly.
- The medication list is UK-specific; another country needs another converter.
