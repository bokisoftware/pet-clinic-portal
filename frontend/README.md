# web

React 19, MUI 7, TanStack Query, a typed `openapi-fetch` client generated from each service's
OpenAPI document, served by nginx in production.

**Three portals in one app:** pet owners under `/portal/<clinic>`, clinic staff under `/clinic`,
administrators under `/admin` (`src/portals/`). Shared pieces live in `src/components/`, one per
folder with its own CSS file (ADR 0008). Every screen works at 390 px; on a phone the navigation is
a drawer and forms open as full pages.

**Run alone:** `make up` serves it with Vite on port 5173; `make test-web` runs the component tests
(Vitest, Testing Library, MSW); end-to-end tests are in `e2e/` (`make test-e2e`).

**Worth reading:** `src/components/AppShell/AppShell.tsx`, `src/api/client.ts` (token refresh and
the AI fallback flag), `src/components/Tour/Tour.tsx`, `src/portals/vet/pages/TodayPage/`.
