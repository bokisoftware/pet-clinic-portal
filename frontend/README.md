# web

React 19, MUI 7, TanStack Query, React Router, a typed `openapi-fetch` client generated from each
service's OpenAPI document (`src/api/*.generated.ts`), served by nginx in production.

**Three portals in one app:** pet owners under `/portal/<clinic>`, clinic staff under `/clinic`,
administrators under `/admin` (`src/portals/`). The public pages (sign-in, sign-up, owner
registration and activation, demo, privacy) live in `src/pages/` and share the `PublicPage` layout. Shared pieces live in `src/components/`, one per
folder with its own CSS file (ADR 0008); `make components` checks the folder structure. Every
screen works at 390 px: below 720 px (`usePhone` in `src/lib/usePhone.ts`) the navigation is a
drawer and forms (`FormSheet`) open as full pages.

**Data and errors:** every mutation hook awaits its query invalidation in `onSuccess`, so a
`mutateAsync` resolves once the affected lists have refetched; pages do not invalidate after a
hook. A crash inside any route shows `RouteError` and is reported to Sentry or GlitchTip when the
image is built with `VITE_SENTRY_DSN` (`VITE_SENTRY_ENVIRONMENT` and `VITE_SENTRY_RELEASE` are
optional; the release defaults to `pet-portal-web@<package version>`). The SDK is loaded only
then, without personal data, breadcrumbs or query strings. In a demo session the banner's Help menu
also opens "Under the hood": the sandbox's latest outbox events, refreshed every three seconds, and
"AI features" (`/demo/ai`, `src/pages/AiFeaturesPage`), a map of every AI feature by role.

**Browser-only features:** dictation into the vet's raw visit notes uses the browser's speech
recognition through `src/lib/useDictation.ts` (feature-detected, continuous, interim results, stops
when the tab is hidden); the button only renders when the api exists. Owners get an "Explain"
link on lab, imaging and visit rows (`src/components/RecordExplainPanel`).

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

**Run alone:** `make up` serves it with Vite on port 5173 (`WEB_DEV_PORT`); `make test-web` runs the
component tests (Vitest, Testing Library, MSW); `make coverage` enforces 97% lines and statements,
90% branches and 86% functions. `make client` regenerates the API clients after a service's
OpenAPI document changes. End-to-end tests are in `e2e/` (`make test-e2e`).

**Worth reading:** `src/components/AppShell/AppShell.tsx`, `src/api/client.ts` (token refresh and
the AI fallback flag from `src/lib/aiFallback.ts`), `src/components/Tour/Tour.tsx`,
`src/portals/vet/pages/TodayPage/`, `src/portals/vet/pages/AppointmentPage/HomeCareSheet/` (an AI draft the vet edits in a `FormSheet` before it is filed as a record) and `src/portals/owner/components/PrepDialog/` (the owner's how-to-prepare checklist).
