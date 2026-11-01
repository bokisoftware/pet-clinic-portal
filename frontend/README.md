# web

React 19, MUI 7, TanStack Query, React Router, a typed `openapi-fetch` client generated from each
service's OpenAPI document (`src/api/*.generated.ts`), served by nginx in production.

**Three portals in one app:** pet owners under `/portal/<clinic>`, clinic staff under `/clinic`,
administrators under `/admin` (`src/portals/`). The public pages (sign-in, sign-up, owner
registration and activation, demo, privacy) live in `src/pages/` and share the `PublicPage` layout. Shared pieces live in `src/components/`, one per
folder with its own CSS file (ADR 0008); `make components` checks the folder structure. Every
screen works at 390 px: below 720 px (`usePhone` in `src/lib/usePhone.ts`) the navigation is a
drawer and forms (`FormSheet`) open as full pages.

**Run alone:** `make up` serves it with Vite on port 5173 (`WEB_DEV_PORT`); `make test-web` runs the
component tests (Vitest, Testing Library, MSW); `make coverage` enforces 97% lines and statements,
90% branches and 86% functions. `make client` regenerates the API clients after a service's
OpenAPI document changes. End-to-end tests are in `e2e/` (`make test-e2e`).

**Worth reading:** `src/components/AppShell/AppShell.tsx`, `src/api/client.ts` (token refresh and
the AI fallback flag from `src/lib/aiFallback.ts`), `src/components/Tour/Tour.tsx`,
`src/portals/vet/pages/TodayPage/`.
