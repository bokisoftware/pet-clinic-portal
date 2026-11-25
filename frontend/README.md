# web

React 19, MUI 7, TanStack Query, React Router, react-hook-form and react-joyride for the portal tour, served as static files behind the gateway in production.

**The contract is generated (ADRs 0028 and 0029).** Hey API reads the merged OpenAPI document of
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
folder with its own CSS file (ADR 0008); `make components` checks the folder structure. Every
screen works at 390 px: below 720 px (`usePhone` in `src/lib/usePhone.ts`) the navigation is a
drawer and forms (`FormSheet`) open as full pages.

**Data and errors:** a successful mutation refreshes the server data on screen
(`src/api/queryClient.ts`) before its `onSuccess` runs; screens call `mutate` and show
`mutation.error`, and only the save bar waits on a save, so it can report which section failed. A crash inside any route shows `RouteError` and is reported to Sentry or GlitchTip when the
image is built with `VITE_SENTRY_DSN` (`VITE_SENTRY_ENVIRONMENT` and `VITE_SENTRY_RELEASE` are
optional; the release defaults to `pet-portal-web@<package version>`). The SDK is loaded only
then, without personal data, breadcrumbs or query strings. In a demo session the banner's Help menu
also opens "Under the hood": the sandbox's latest outbox events, refreshed every three seconds, and
"AI features" (`/demo/ai`, `src/pages/AiFeaturesPage`), a map of every AI feature by role.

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
dashboard filtered by clinic and period (both in the URL): KPI tiles with the change against the
period before, an AI analysis card whose findings highlight the tile or chart they rest on and
whose follow-up questions go to the question console below, and hand-drawn SVG charts
(`src/portals/admin/components`: `BarChart` grouped or stacked, `LineChart`, `RankedBars`,
`Heatmap`). Every chart card switches to a table of its numbers; a refetch keeps the previous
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
is already filled in), counts the recipients of a new campaign through
`GET /api/campaigns/v1/audience-preview` and saves the audience of a saved one on its own, both
half a second after it changes, so the recipient count and sample stay live, previews the
email and the notification, sends a test to the signed-in user, and sends now or schedules within
90 days. The campaigns service (`src/api/generated/campaigns/`) answers with problem details; `lib/campaigns.ts` turns 409, 422, 429 and 502 into plain words and field
errors land next to their field. A `campaign.message` notification shows its title and first
line; choosing it records the click (`POST /api/campaigns/v1/deliveries/<id>/click`) and then
opens the link, an app path with the router and anything else in a new tab.

**Email:** the app has no mail page. Campaign and transactional email goes out from the campaigns
service over SMTP and, in every stack here, lands in Mailpit, which the operator reads in its own UI
(`../docs/email.md`).

**Run alone:** `make up` serves it from `web-dev` with Vite on host port 7401 (`WEB_DEV_PORT`), which
proxies `/api` and `/socket.io` to `gateway-dev`; `make test-web` runs the
component tests (Vitest, Testing Library, MSW); `make coverage` enforces 97% lines and statements,
90% branches and 86% functions. `make contract` regenerates the client after a backend changes; during
`make up`, `openapi-watch`, `merge-watch` and `client-watch` do it for the api on every save. End-to-end tests are in
`e2e/` (`make test-e2e`).

**Worth reading:** `src/components/layout/AppShell/AppShell.tsx`, `src/api/authFetch.ts` (token refresh and
the AI fallback flag from `src/lib/aiFallback.ts`), `src/components/layout/AppShell/PortalTour/Tour/Tour.tsx`,
`src/portals/vet/pages/TodayPage/`, `src/portals/vet/pages/AppointmentPage/HomeCareSheet/` (an AI draft the vet edits in a `FormSheet` before it is filed as a record) and `src/portals/owner/components/PrepDialog/` (the owner's how-to-prepare checklist).

**Third-party:** the dog, cat, rabbit, bird and turtle glyphs come from Material Design Icons by
Pictogrammers (`@mdi/js`), icons under the Apache License 2.0
(https://www.apache.org/licenses/LICENSE-2.0); the package's licence file is `node_modules/@mdi/js/LICENSE`.
