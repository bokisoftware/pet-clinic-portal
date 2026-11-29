# web

React 19, MUI 7 with MUI X Charts and MUI X Date Pickers (dayjs), TanStack Query, React Router, react-hook-form and react-joyride for the guide, served as static files behind the gateway in production.

**The contract is generated.** Hey API reads the merged OpenAPI document of
all five backends (`services/gateway/openapi.json`) and writes `src/api/generated/`: the types with enums as runtime objects, the SDK, TanStack Query options, keys and
mutations, Zod schemas, faker data and MSW handlers. Components call those options with
`useQuery` and `useMutation` directly; a successful mutation refreshes the server data on screen.
The generated client takes its settings from `src/api/clientConfig.ts`: same-origin credentials and
`authFetch` (bearer token, one refresh and retry after a 401). Calls use relative URLs; a failed
call throws the generated `ProblemDetails`, read by `src/api/problems.ts`. Forms validate their request body with the generated Zod schema through
`src/lib/bodyResolver.ts`, and tests mock the network with the generated MSW handlers. Every type
that is not generated lives in a `.types.ts` file next to the module that uses it; ESLint enforces
it, and `pnpm lint` fails on a hand-typed copy of an api enum. Dates, numbers and money are
formatted in `src/lib/format.ts` with the user's date order, clock and time zone; ESLint rejects
`new Intl.*` and `toLocaleString` anywhere else. Loading, error, empty and loaded states go through
`QueryView` (`src/components/ui/QueryView`). Both booking flows share `useBookingDefaults`, so
"today" is the clinic's day and the default length is the clinic's.

**Three portals in one app:** pet owners under `/portal/<clinic>`, clinic staff under `/clinic`,
administrators under `/admin` (`src/portals/`). The public pages (sign-in, sign-up, owner
registration and activation, demo, privacy) live in `src/pages/` and share the `PublicPage` layout. Shared pieces live in `src/components/`, one per
folder with its own CSS file; `make components` checks the folder structure. Every
screen works at 390 px: below 720 px (`usePhone` in `src/lib/usePhone.ts`) the navigation is a
drawer and forms (`FormSheet`) open as full pages.

**Data and errors:** a successful mutation refreshes the server data on screen
(`src/api/queryClient.ts`) before its `onSuccess` runs; screens call `mutate` and show
`mutation.error`, and only the save bar waits on a save, so it can report which section failed. A crash inside any route shows `RouteError` and is reported to Sentry or GlitchTip when the
image is built with `VITE_SENTRY_DSN` (`VITE_SENTRY_ENVIRONMENT` and `VITE_SENTRY_RELEASE` are
optional; the release defaults to `pet-portal-web@<package version>`). The SDK is loaded only
then, without personal data, breadcrumbs or query strings. In a demo session the banner's Guide lists the walkthroughs (`src/lib/guide.ts`) and links to how
the demo works and to "AI features" (`/demo/ai`, `src/pages/AiFeaturesPage`): how the AI features
work, what happens to the data, how to turn them off, and a map of every feature by role.

**Pet pictures:** `PetAvatar` (`src/components/pets/PetAvatar`) shows the pet's photo, or without one
the `SpeciesIcon` glyph for its species on the species tint: a dog, cat or rabbit face, a bird or
a turtle for reptiles. `other` and any species the app does not know get the clinic's paw (the MUI
`Pets` icon). Every place that shows a pet's picture goes through `PetAvatar`.

**Browser-only features:** dictation into the vet's raw visit notes uses the browser's speech
recognition through `src/lib/useDictation.ts` (feature-detected, continuous, interim results, stops
when the tab is hidden); the button only renders when the api exists. Owners get an "Explain"
link on lab, imaging and visit rows (`src/portals/owner/components/RecordExplainPanel`).

**Assistant:** owner › Assistant (`src/portals/owner/pages/AssistantPage`) keeps its chats on the
server. The open chat is in the address (`assistant/<id>`), so a reload brings it back; past chats
of the chosen pet sit in a side list grouped Today, Yesterday, Previous 7 days, Previous 30 days and
then by month (a drawer from the Chats button on a phone), each with a ⋮ menu whose Delete chat
asks first. The page sends only the new question and the chat's id; choosing another pet starts a
new chat for it.

**Admin analytics:** `/admin/analytics` (`src/portals/admin/pages/AnalyticsPage`) opens with a
dashboard filtered by clinic and period (both in the URL; the period comes from the shared
`PeriodPicker` in `src/components/ui`, with quick ranges and a calendar for any two dates): KPI tiles with the change against the
period before, an AI analysis card whose findings highlight the tile or chart they rest on and
whose follow-up questions go to the question console below, and charts
(`src/portals/admin/components`: `BarChart` and `LineChart` on MUI X Charts, `RankedBars` and
`Heatmap` in plain CSS). Every chart card switches to a table of its numbers; a refetch keeps the previous
figures dimmed instead of flashing skeletons.

**Campaigns:** admins (`/admin/campaigns`, real clinics only: campaigns of demo sandboxes are left
out using the admin clinic list's `demoSandbox` flag, with a clinic and a status filter in the
address) and clinic managers (`/clinic/campaigns`, behind `ManagerGate`) share the pages in
`src/portals/admin/pages/Campaign*`: a list with status and the share of recipients who opened and
clicked, an editor (`campaigns/new`, `campaigns/<id>/edit`; a `FormSheet` on a phone) and a detail
page with the funnel of people (recipients, delivered, opened or read, clicked, as shares of the
recipients), the per-channel rates of messages, clicks per link (app links shown as their path) and
the timeline drawn with the admin chart components. The editor writes a draft with AI from a
one-line goal (`POST /api/v1/campaigns/draft`: the text and the audience, after asking when either
is already filled in), takes its audience either from filters or from pet owners picked by name, counts the recipients of a new campaign through
`GET /api/campaigns/v1/audience-preview` and saves the audience of a saved one on its own, both
half a second after it changes, so the recipient count and sample stay live, previews the
email and the notification, sends a test to the signed-in user, and sends now or schedules within
90 days. The campaigns service (`src/api/generated/campaigns/`) answers with problem details; `lib/campaigns.ts` turns 409, 422, 429 and 502 into plain words and field
errors land next to their field. A `campaign.message` notification shows its title and first
line; choosing it records the click (`POST /api/campaigns/v1/deliveries/<id>/click`) and then
opens the link, an app path with the router and anything else in a new tab.

**Email:** the app has no mail page. Campaign and transactional email goes out from the campaigns
service over SMTP and, in every stack here, lands in Mailpit, which the operator reads in its own UI
(`../services/campaigns/README.md#email`).

**Run alone:** `make up` serves it from `web-dev` with Vite on host port 7401 (`WEB_DEV_PORT`), which
proxies `/api` and `/socket.io` to `gateway-dev`; `make test-web` runs the
component tests (Vitest, Testing Library, MSW); `make coverage` enforces 97% lines and statements,
90% branches and 86% functions. `make contract` regenerates the client after a backend changes; during
`make up`, `openapi-watch`, `merge-watch` and `client-watch` do it for the api on every save. End-to-end tests are in
`e2e/` (`make test-e2e`).

**Worth reading:** `src/components/layout/AppShell/AppShell.tsx`, `src/api/authFetch.ts` (token refresh and
the AI fallback flag from `src/lib/aiFallback.ts`), `src/components/layout/AppShell/GuideRunner/RunningGuide/RunningGuide.tsx` (a walkthrough on react-joyride that crosses roles and pages), `src/app/theme.ts` (light, dark and ten colour themes), `src/components/ui/AiBadge/` and `src/lib/useAiFeature.ts` (the AI mark and the switch behind it),
`src/portals/vet/pages/TodayPage/`, `src/portals/vet/pages/AppointmentPage/HomeCareSheet/` (an AI draft the vet edits in a `FormSheet` before it is filed as a record) and `src/portals/owner/components/PrepDialog/` (the owner's how-to-prepare checklist).

**Third-party:** the dog, cat, rabbit, bird and turtle glyphs come from Material Design Icons by
Pictogrammers (`@mdi/js`), icons under the Apache License 2.0
(https://www.apache.org/licenses/LICENSE-2.0); the package's licence file is `node_modules/@mdi/js/LICENSE`.

## Design

Pet Portal is a work tool for a clinic. It should read as one, in the way Jira, Stripe's dashboard
and Gmail do: a chosen typeface, a dense quiet work surface, colour only where it means something.

**Type.** IBM Plex Sans (400, 500, 600), self-hosted. Body 14/20, secondary 13, captions 12, page
titles 20/600, section titles 14/600. IBM Plex Mono for identifiers a person reads back or copies
(invoice numbers, microchips) and for the `AI` tag: use the `mono` class or `mono: true` on a header
fact. Numbers are tabular everywhere. No uppercase labels, no letter-spacing tricks.

**Surfaces.** The work surface is white. The side menu is the one dark surface (`--color-sidebar`)
and carries the product's identity. Sections are flat: a 14px title over a 1px rule
(`SettingsSection`), not a card. A bordered panel (`Paper variant="outlined"`, 6px) is for a
self-contained object only: a chart, a table, a conversation. Never a card inside a card, and no
shadows except on floating layers.

**Layers in dark.** Three: page, panel, floating. Each is lighter than the one below, floating
layers have a visible border and dim the page behind them. `colors.test.ts` fails if that order or
the text contrast (7:1 primary, 4.5:1 secondary) breaks.

**Radius.** 3px tags, 4px controls, 6px panels and menus, 8px dialogs. Circles only for unread dots
and round photos. No pills.

**Colour.** One accent (indigo by default, nine alternatives), used for the primary button, links,
the selected tab and focus. Status is plain text with a small coloured dot before it (`StatusDot`), never a boxed tag: no dot for neutral, the
accent for in progress, green, amber and red for what they usually mean. No gradients, no glows, no
tinted icon tiles, no coloured stripe on the edge of a row or card.

**Controls.** 32px buttons, one filled primary per screen, the rest outlined on white. Text fields
are outlined with the label above the field, never floating inside it. Segmented choices are a
bordered group; independent filters are bordered toggles of the same height. Switches are small.

**Density.** Table rows about 40px with a tinted header row; side menu items 34px; page padding
24px. Spacing is for grouping, not for looking airy.

**Icons.** An icon is for an action, a status or a place in the menu. No icon above a number, no
icon in a tinted circle, no icon next to a heading because the heading looked bare.

**Words.** A label says what the thing is. No sentence under a title explaining the title, no hint
under an empty field, no greeting as a page title.

## Why it is built this way

### Plain CSS files per component instead of CSS-in-JS

Every component folder holds `Name.tsx`, `Name.css` and `index.ts` (Frontend Rules in [`docs/README.md`](../docs/README.md#18-frontend-rules)), and all
styling lives in the CSS file, imported at the top of the component. Rules are nested under the
component's kebab-case root class with native CSS nesting, so `.header` in one component never
collides with `.header` in another. Colours and radii come from MUI's CSS variables
(`var(--mui-palette-*)`, `var(--mui-shape-borderRadius)`); spacing is written in px multiples of 8.
`createTheme({ cssVariables: true })` publishes those variables, and
`<StyledEngineProvider injectFirst>` puts MUI's own styles before ours so component CSS overrides
defaults at equal specificity without `!important`.

`sx`, `style`, `styled()`, Emotion imports, CSS modules and preprocessors are rejected by ESLint
(`frontend/eslint.config.js`) and by `scripts/audit.sh`; the folder shape is
enforced by `scripts/check-components.mjs`. MUI variant props (`variant`, `color`, `size`) remain
the way to choose a component's built-in look.

What follows from it:

- A component's complete styling is one file next to it; reviews see markup and CSS side by side.
- Global class names are safe because every rule is scoped by nesting under the root class.
- Theme changes happen once in `app/theme.ts`; components pick them up through CSS variables.
- Icons come from `@mui/icons-material` path imports; `@emotion/*` stays an MUI peer dependency only.

### The web app's contract is generated with Hey API

- **Backends are the source of truth.** Every operation has a verb-first camelCase
  `operationId` (`listPets`, `confirmAppointment`). Every enum and reused object is a named
  schema. Rules the web app needs are served by the api: `GET /api/v1/meta` (owner record kinds,
  appointment lengths), `explainable` on each record, `GET /api/v1/demo/accounts`. Validation
  that lived in service code moved into the schema where the web app needs it (the clinic
  address pattern), and the documents service names its template sections.
- **Hey API generates the whole client.** `frontend/openapi-ts.config.ts` runs
  `@hey-api/openapi-ts` once, over the merged document the gateway publishes, into
  `frontend/src/api/generated/`: types with enums as runtime objects, the SDK on the fetch client, TanStack Query options, query keys and
  mutations, Zod schemas, faker data and MSW handlers. Generated files are committed and never
  edited; `scripts/finish-generated.mjs` only marks the generator's runtime files unchecked
  because they do not compile under `exactOptionalPropertyTypes`.
- **One client, configured by the generator.** The generated client reads its settings from
  `src/api/clientConfig.ts` (the generator's runtime config file): same-origin credentials and
  `authFetch`, which adds the bearer token and refreshes and retries once after a 401. Calls use
  relative URLs; the gateway serves the page and every api on one origin. A failed call throws the
  generated `ProblemDetails` body, which `src/api/problems.ts` recognises with the generated
  validator.
- **Components call the generated options directly** with `useQuery` and `useMutation`. A
  successful mutation refreshes the server data on screen (`src/api/queryClient.ts`), so no
  component keeps lists of cache keys. Queries that are costly or download files opt out with
  `meta: MANUAL_REFRESH`; mutations that change nothing others show use `meta: NO_REFRESH`.
- **Forms validate with the generated Zod schemas.** `lib/bodyResolver.ts` maps a form's values
  to the request body and validates that with the schema, with one set of plain messages.
  Form-only checks extend the generated schema.
- **Tests mock with the generated MSW handlers**, so a renamed or removed endpoint fails to
  compile instead of mocking a URL that no longer exists.
- **Types live in `.types.ts` files.** Api types come only from `src/api/generated`. Every other
  type sits in a `.types.ts` file next to the module that uses it.

What follows from it:

- A backend change that the web app does not follow fails `make check` (stale contract, then the
  typecheck) before it can be pushed.
- Field limits and messages in forms are the api's; a form shows "Required" and "At least 10
  characters" rather than field-specific copy.
- A field that sets a password is `components/ui/PasswordField`: show and hide, a strength bar and
  the reason a password is weak, from zxcvbn (`@zxcvbn-ts`, loaded when the field is first used).
  `lib/strongPassword.ts` wraps the form's resolver with the same rule the api enforces
  (`services/portal/src/common/auth/password-policy.ts`), so the form and the api agree.
- Settings pages are tabs (`components/ui/SettingsTabs`) with the tab in the address
  (`?tab=appearance`), so the guide and the AI mark link straight to a tab.
- Images fetched with a token are shown through `lib/useObjectUrl.ts`, which keeps one URL per
  image for every component showing it and frees it after the last one is gone.
- The billing and campaigns documents carry no field limits for some bodies (the price list), so
  those forms keep their own rules.
