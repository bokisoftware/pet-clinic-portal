# 0008. Plain CSS files per component instead of CSS-in-JS

Date: 2026-10-13

## Status

Accepted

## Context

MUI ships with Emotion and offers `sx`, `styled()` and theme callbacks. They are convenient for
one-off tweaks but scatter styling across props, make a component's look hard to review in one
place, and tie every style to JavaScript. The contributors read CSS fluently; the teaching goal
asks for one obvious way to do each thing.

## Decision

Every component folder holds `Name.tsx`, `Name.css` and `index.ts` (section 18.1), and all
styling lives in the CSS file, imported at the top of the component. Rules are nested under the
component's kebab-case root class with native CSS nesting, so `.header` in one component never
collides with `.header` in another. Colours and radii come from MUI's CSS variables
(`var(--mui-palette-*)`, `var(--mui-shape-borderRadius)`); spacing is written in px multiples of 8.
`createTheme({ cssVariables: true })` publishes those variables, and
`<StyledEngineProvider injectFirst>` puts MUI's own styles before ours so component CSS overrides
defaults at equal specificity without `!important`.

`sx`, `style`, `styled()`, Emotion imports, CSS modules and preprocessors are rejected by ESLint
(`frontend/eslint.config.js`, section 18.7) and by `scripts/audit.sh`; the folder shape is
enforced by `scripts/check-components.mjs`. MUI variant props (`variant`, `color`, `size`) remain
the way to choose a component's built-in look.

## Consequences

- A component's complete styling is one file next to it; reviews see markup and CSS side by side.
- Global class names are safe because every rule is scoped by nesting under the root class.
- Theme changes happen once in `app/theme.ts`; components pick them up through CSS variables.
- Icons come from `@mui/icons-material` path imports; `@emotion/*` stays an MUI peer dependency only.
