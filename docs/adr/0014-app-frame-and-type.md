# 0014. App frame, type and phone forms

Date: 2026-10-31

## Status

Accepted. Replaces the type scale in 0010 and the header rule in section 18.16 of the
specification.

## Context

The app loaded Roboto at 400, 500 and 700 while the theme asked for 600, so every heading
was a faked weight. The header put the navigation on a second, scrolling row on a phone,
forms opened as small popups on a 390 px screen, and the footer repeated the navigation.
Statuses were filled red, green and orange chips, and cards carried coloured left borders.

## Decision

- **Type.** Figtree, self-hosted as a variable font (`@fontsource-variable/figtree`), so 500
  and 600 are real weights. 15 px body, 14 px secondary text, 22 px page headings at 600,
  buttons at 500, tabular numerals. No uppercase or letter-spaced labels.
- **Frame.** A sidebar with icon and label per section, the bell beside the clinic name, and
  the signed-in user with a log-out button at the bottom. It folds to an icon rail between
  720 and 1099 px. Under 720 px it is a drawer opened from a top bar that holds the menu
  button, the clinic name and the bell.
- **Footer.** Clinic name, address and today's hours only; no links. One row on a desktop,
  three lines on a phone.
- **Forms.** Every create and edit form is a `FormSheet`: a dialog on a desktop and a
  full-screen page on a phone, with a back arrow, the title and the save button in its top
  bar. The phone's back gesture closes it. Confirmations stay small dialogs.
- **Controls.** Filled text fields with the label inside, outlined buttons on white,
  pill toggles, 8 px control radius, 12 px card radius, no shadows except on floating
  layers.
- **Status.** A coloured dot before the word (`StatusDot`), never a filled coloured chip.
  No coloured accent borders.
- **Tables** do not wrap cells on a phone; they scroll sideways inside `table-scroll`.

## Consequences

- AppShell class names carry a `shell-` prefix so page classes such as `.nav` or `.content`
  are not caught by the shell's rules.
- The e2e suite runs at desktop width, where the sidebar shows the user name and the log-out
  button directly; on a phone they are in the drawer.
- Values that only exist at run time (calendar block positions, chart bar heights) are set as
  CSS custom properties from a ref with `lib/cssVars.ts` and read by the component's stylesheet.
  The `style` and `sx` props stay banned.
- Settings pages are always-editable sections. A save bar appears once anything changed, saves
  every changed section, stays up when a save fails, and leaving the page with unsaved changes
  asks first (`SaveBar`, `lib/saveBar.ts`). Records use object pages: a header with identity,
  facts and actions, and tabs whose state is in the URL.
