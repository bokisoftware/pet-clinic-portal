# Frontend

## Frontend Rules

Enforced by ESLint and Stylelint, both part of `make check`.

### 18.1 Component folders
1. Every React component lives in its own folder named after it, containing `Name.tsx` (a named export), `Name.css`, `index.ts` (`export { Name } from './Name';`) and optionally `Name.test.tsx`. Its prop types, constants and small helpers live in `Name.tsx`; a helper module that grows large or has its own tests is `Name.helpers.ts` next to it.
2. A sub-component used only by one component is a folder nested inside it. Components shared within one portal go in `portals/<portal>/components/`, those used only by the public pages in `pages/components/`. Components shared across portals go in `src/components/<group>/`, where the group says what they are about: `ui`, `layout`, `auth`, `account`, `pets`, `records`, `appointments`, `messaging`, `files`, `team`.
3. Hooks shared across the app are in `src/hooks`, plain functions in `src/lib`, test helpers in `src/testing`.
4. Imports go through the folder: `import { PetCard } from './PetCard'`.
5. Pages and shells are components too.

### 18.2 MUI
7. Every UI element is an MUI v7 component imported by path (`import Button from '@mui/material/Button'`); barrel imports are rejected. Raw HTML only for structural wrappers and text inside `Typography`.
8. Variant props (`variant`, `color`, `size`, `fullWidth`...) are fine; the style escape hatches in 18.3 are not.
9. The theme is created once in `app/theme.ts` with `cssVariables: true`: IBM Plex Sans, 15px base, `body1` 15px/1.55, headings 16–26px at weight 600, sentence-case buttons; component overrides keep tables, inputs, chips and alerts on the same scale. `Providers` wraps the app in `StyledEngineProvider injectFirst`, so component CSS files override MUI defaults at equal specificity without `!important`.

### 18.3 Styling
10. **No `sx`. No `style`. No `styled()`. No emotion. No CSS-in-JS. No inline `<style>`.** ESLint rejects them.
11. All styling lives in the component's CSS file, imported at the top of the component: `import './Name.css'`. Plain CSS, global scope, no CSS modules, no preprocessor.
12. The component's root element carries the component name in kebab-case; inner elements carry short descriptive names.
13. Every rule is nested under the root class with native CSS nesting.
14. Conditional classes are composed with `clsx`.
15. Palette and shape come from MUI's CSS variables (`var(--mui-palette-primary-main)`). No hex colours in component CSS.
16. Responsive rules are media queries in the same CSS file. Every page works at 390 px: below 720 px the `AppShell` sidebar becomes a drawer opened from a top bar, forms open as full-screen `FormSheet` pages, tables sit in a `TableContainer` with the global `table-scroll` class, and running text is capped at 72ch (`.measure`).

### 18.4 Data and state
17. Components call the generated TanStack Query options and mutations (`api/generated/@tanstack/react-query.gen.ts`) with `useQuery` and `useMutation`, and the generated SDK for one-off calls. Nothing calls `fetch` for api data.ts` reads a static file). Types of api data come only from `api/generated`; every other type lives in a `.types.ts` file next to its module (ESLint enforces it).
18. Server state lives in TanStack Query, auth in `auth/store.ts`, everything else in local component state.
19. Forms: react-hook-form with MUI inputs, validated against the generated Zod schema of their request body (`lib/bodyResolver.ts`). The API is the authority: the `errors` of a problem response are shown field by field. Settings forms use the `SaveBar` (dirty tracking, discard, a guard when leaving with unsaved changes).
20. Every page renders `LoadingState` while pending and `ErrorState` on error.

### 18.5 Testability
21. `data-testid` on every page root (`{page}-page`), every shell root (`owner-shell`, `vet-shell`, `admin-shell`), every interactive element (`{action}-button`, `{field}-input`, `{name}-select`), every list item (`{entity}-item`) and the notification elements in 12.7. Kebab-case, stable, never derived from display text.
22. A component with logic has a unit test.
23. A new page gets a line in `e2e/fixtures/pages.ts` and a new overlay, sheet, menu or tour step a line in `e2e/tests/layout/overlays.spec.ts`, so the geometry gate covers it.

### 18.6 Routing
24. Public routes: `/` (clinic login), `/admin/login`, `/signup`, `/privacy`, `/demo`, `/demo/how-it-works`, `/demo/ai`, `/portal/:clinicSlug` (owner login), `/portal/:clinicSlug/register`, `/portal/:clinicSlug/activate`. Portals: `/portal/:clinicSlug/*`, `/clinic/*` (campaign routes behind `ManagerGate`), `/admin/*`. Entity ids in routes and `petId` query params are `short-uuid` ids (`utils/ids.ts`: `toShortId`, `toUuid`; a raw UUID is accepted too). The API only receives UUIDs.
25. `RoleGate` reads the role and clinic from the session. No session → that portal's login. Wrong role → the user's home, or a role switch when the account holds the role. An owner portal slug that does not match the session's clinic → logout.

### 18.7 ESLint rules (frontend `eslint.config.js`)
```js
'no-restricted-syntax': ['error',
  { selector: "JSXAttribute[name.name='sx']",    message: 'No sx. Put styles in the component CSS file.' },
  { selector: "JSXAttribute[name.name='style']", message: 'No inline styles. Put styles in the component CSS file.' },
  { selector: "ImportDeclaration[source.value='@mui/material']", message: 'Import MUI components by path.' },
],
'no-restricted-imports': ['error', { paths: [
  { name: '@mui/material/styles', importNames: ['styled'], message: 'No styled(). Use CSS files.' },
  { name: '@mui/system', message: 'No sx/system styling. Use CSS files.' },
  { name: '@emotion/styled', message: 'No emotion. Use CSS files.' },
  { name: '@emotion/react', message: 'No emotion. Use CSS files.' },
]}],
'import/no-default-export': 'error',
```
