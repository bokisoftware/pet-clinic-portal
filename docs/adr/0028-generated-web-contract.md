# 0028. The web app's contract is generated with Hey API

Date: 2026-11-04

## Status

Accepted.

## Context

The web app talks to five backends: the api (Node), billing and campaigns (.NET), insights and
documents (Python). It used typed path maps from `openapi-typescript`, but everything on top of
them was written by hand: a wrapper per service, about forty hook files with their own cache
keys, a `types.ts` of aliases, copies of enum values (species, record kinds, statuses), copies of
api rules (the record kinds an owner may add, which records can be explained, appointment
lengths, the demo accounts) and form rules that repeated the api's limits. Each copy could drift
from the backend without any check failing.

## Decision

- **Backends are the source of truth.** Every operation has a verb-first camelCase
  `operationId` (`listPets`, `confirmAppointment`). Every enum and reused object is a named
  schema. Rules the web app needs are served by the api: `GET /api/v1/meta` (owner record kinds,
  appointment lengths), `explainable` on each record, `GET /api/v1/demo/accounts`. Validation
  that lived in service code moved into the schema where the web app needs it (the clinic
  address pattern), and the documents service names its template sections.
- **Hey API generates the whole client.** `frontend/openapi-ts.config.ts` runs
  `@hey-api/openapi-ts` once, over the merged document the gateway publishes (ADR 0029), into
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

## Gates

- `make contract` exports the five documents, merges them into the gateway document and
  regenerates the client. `make contract-check`
  does the same and fails when the result differs from what is committed; it runs first in
  `make check`, so the pre-push hook runs it.
- During `make up`, `openapi-watch` rewrites `services/portal/openapi.json` when the api's source
  changes, `merge-watch` merges the documents again and `client-watch` regenerates the client.
- ESLint rejects type declarations outside `.types.ts` files, and `make lint` fails when frontend
  code copies all values of an api enum instead of reading the generated object.

## Consequences

- A backend change that the web app does not follow fails `make check` (stale contract, then the
  typecheck) before it can be pushed.
- Field limits and messages in forms are the api's; a form shows "Required" and "At least 8
  characters" rather than field-specific copy.
- The billing and campaigns documents carry no field limits for some bodies (the price list), so
  those forms keep their own rules.
