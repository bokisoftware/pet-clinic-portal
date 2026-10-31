# 0013. No comments in code

Date: 2026-10-31

## Status

Accepted.

## Context

Comments drifted from the code they described, repeated what a name already said, or carried
section numbers and ADR references that only made sense next to the specification. One rule
depended on a comment: the audit recognised admin-only `clinicId` fields by a trailing
`// admin-only`.

## Decision

The code has no comments. What a comment used to say goes into a name, a type, a test or an ADR.
Three checks enforce it, and all three run in `make check`:

- ESLint rule `local/no-comments` in the backend, frontend and e2e packages. Lint directives,
  `@ts-` directives, triple-slash references and shebangs are allowed.
- Stylelint (`stylelint-config-standard`) for the frontend CSS, with `comment-pattern` set so
  that every comment fails.
- `scripts/audit.sh` for shell, Docker, compose, Makefile, env, nginx, SQL migration and HTML
  files. It keeps the lines that do work: shebangs, the Dockerfile `# syntax=` line, `make help`
  annotations (`## text`) and Drizzle's `--> statement-breakpoint`.

Admin-only `clinicId` fields use the named schemas `AdminClinicId` and `AdminArticleClinicId`,
which also document the rule in the OpenAPI output, and the audit checks for those names.

## Consequences

- Generated files (`frontend/src/api/client.generated.ts`) keep the comments their generator
  writes; they are excluded from linting.
- A reviewer who wants an explanation asks for a better name or an ADR, not a comment.
