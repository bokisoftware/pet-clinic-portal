# 0010. Readable type scale, phone-width layouts, and short ids in URLs

Date: 2026-10-18

## Status

Accepted. Refines section 18.2 (theme) and the route shapes of section 3. The type scale and the
phone header were replaced by ADR 0014.

## Context

The first pass used MUI's defaults: 14px body text, 12px captions, light-grey secondary text, uppercase
buttons, and raw UUIDs in every detail-page URL. At phone width the header clipped and tables broke the
page. The schedule had no visible date and showed a bare "None" for an empty day.

Published guidance converges on the same handful of rules: a 16px base, unitless line-height near 1.5 for
body and 1.1–1.3 for headings, a modest modular scale (about 1.25 per step) with no more than five or six
sizes, a 45–75 character measure for running text, contrast of at least 4.5:1 (7:1 preferred for small
text), and no all-caps for anything longer than a label.

## Decision

- `frontend/src/app/theme.ts` is the single source of the type scale: 16px base, `body1` 1rem/1.5,
  `body2` 0.9375rem, `caption` 0.875rem, headings 1.125–2.75rem at line-height 1.15–1.3, buttons and
  toggles in sentence case at weight 600. `text.secondary` is `#4b5553` (7.4:1 on white). Table cells,
  inputs, chips and alerts are bumped to the same scale through `components` overrides so no component
  falls back to a 12–13px default. `global.css` caps `p` and `.measure` at 72ch.
- Layouts must work at 390px: the AppShell toolbar wraps into a title row and a scrollable navigation row
  below 760px; every `Table` sits in a `TableContainer.table-scroll`; toolbars use `flex-wrap`.
- Schedule: the toolbar carries the visible range ("Sunday, October 18, 2026" or "Oct 12 – 18, 2026")
  with the appointment count, a native date input (`date-input`), previous/next and a Today button that
  is disabled when already on today. Day view renders an empty-state panel; week view renders a seven-row
  table with the day in the first column and "No appointments" inline.
- Ids in URLs are flickrBase58 short ids produced by `short-uuid` (`frontend/src/lib/ids.ts`,
  `consistentLength: false`): `/portal/north-paws/pets/4Ay6byquhDXTdV` instead of a 36-character UUID.
  Links encode with `toShortId`; pages decode route params and `petId` query params with `toUuid` before
  calling the API. `toUuid` accepts a raw UUID too, so old links and tests that paste a UUID keep working.
  The API and the database never see short ids. The admin analytics trace renders tool arguments as
  `key: value` with clinic ids replaced by clinic names and any other UUID shortened.

## Consequences

- e2e specs assert on URL shape (`/pets/[0-9A-Za-z]{1,22}$`) and on names, not on UUIDs.
- A new entity type that gets a detail route must go through `toShortId`/`toUuid`; `scripts/audit.sh` does
  not enforce this, reviewers do.
- The design tokens stay in one file; component CSS keeps using `var(--mui-*)`.
