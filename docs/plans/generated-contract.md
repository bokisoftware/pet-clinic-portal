# Generated contract

The web app talks to five backends (the Node api, billing and campaigns in .NET, insights and
documents in Python), all behind one gateway (ADR 0029). Everything the web app knows about them
is generated from their merged OpenAPI document with Hey API (`@hey-api/openapi-ts`): types, enum constants, the typed calls, TanStack
Query options and keys, Zod validators and MSW mock handlers. Nothing about the contract is written
by hand in the frontend.

## Backends: the source of truth

- Every operation in every OpenAPI document has a stable, readable `operationId` in camelCase:
  verb first, then the thing (`listPets`, `getPet`, `createAppointment`, `confirmAppointment`,
  `listInvoices`, `getCampaignStats`). Fastify routes set `schema.operationId`; .NET minimal APIs use
  `.WithName(...)`; FastAPI uses a `generate_unique_id_function` that returns the route function
  name, and function names follow the same rule.
- Every enum and every reused object is a named component schema (TypeBox `$id` / `Type.Ref`,
  .NET schema names, Pydantic models), so generated names read like `PetSpecies`, `RecordKind`,
  `AppointmentStatus`, `Pet`, `Appointment` rather than inline anonymous shapes.
- Rules the web app needs come from the api, not from frontend constants: which record kinds an
  owner may add, which records can be explained (a field on the record), the allowed appointment
  lengths, and the demo accounts (served by the api only when demo accounts are on).
- Every service answers errors with the same problem details body and publishes the same
  `ProblemDetails`, `FieldError` and `bearerAuth` components; health endpoints stay out of the
  documents.
- `make openapi` exports all five documents (in containers; nothing extra on the host):
  `services/portal/openapi.json`, `services/{billing,campaigns,insights,documents}/openapi.json`,
  and merges them with Redocly into `services/gateway/openapi.json`. The merge fails when two
  services publish the same path or operation, or one schema name with different content.

## Frontend: generated, then used directly

- `frontend/openapi-ts.config.ts` runs Hey API once over the merged document into
  `frontend/src/api/generated/` with: the TypeScript plugin with enums emitted as runtime JavaScript objects, the
  SDK with the fetch client, the `@tanstack/react-query` plugin (query options, query keys, mutation
  options), the `zod` plugin, the `@faker-js/faker` plugin and the `msw` plugin. Generated files
  are committed and never edited; `frontend/scripts/finish-generated.mjs` marks the generator's
  runtime files unchecked because they do not compile under `exactOptionalPropertyTypes`.
- `frontend/src/api/` keeps only: the generated folder; `clientConfig.ts`, the generator's runtime
  config (same-origin credentials and `authFetch`, which adds the token and refreshes and retries
  once after a 401); `problems.ts`, which recognises the thrown `ProblemDetails` with the
  generated validator; and the query client setup. Calls use relative URLs, since the gateway
  serves the page and every api on one origin.
- Components call the generated query and mutation options with `useQuery`, `useMutation` and
  `useQueries` directly. A successful mutation refreshes the server data on screen
  (`src/api/queryClient.ts`); targeted invalidation uses the generated query keys. Logic that
  combines several calls lives in a plain function next to the component that needs it, or in
  `src/lib` when two portals share it.
- Forms validate with the generated Zod schemas: `src/lib/bodyResolver.ts` maps the form's values
  to the request body and validates that, with one set of plain messages. Form-only checks (a
  repeated password, a day that closes before it opens, unique price codes, a button that needs
  both a label and a link) extend the generated schema. The .NET services publish their limits
  with data annotations on the request records, and a unit test keeps them equal to the limits
  the domain enforces.
- Enum lists (species, sexes, record kinds, statuses) come from the generated enum objects.
  Label and colour maps are typed `Record<GeneratedEnum, …>` so a new value fails the typecheck.
- Web tests mock the network with the generated MSW handlers and generated example data, overriding
  only what a test asserts on.

## Where types live

- API types are imported from `src/api/generated` only. No aliases, no copies, no casts
  of API data (`as`).
- Every other type lives in a `<Name>.types.ts` file in the folder of the component, hook or module
  it belongs to (component props included). `.ts` and `.tsx` implementation files declare no
  `type` or `interface`. An ESLint rule enforces it; `scripts/check-components.mjs` allows the
  `.types.ts` file in a component folder.
- App-wide state (the auth session, the demo session) keeps its types in `src/auth/auth.types.ts`
  and the like. Server state lives only in TanStack Query; nothing copies server data into React
  state or a store.

## Where a generator cannot say it

Four rules have no declaration in their framework, so the service sets them in the framework's
own document hook, and a unit test pins each:

- FastAPI (`petportal_service/app.py`, the `openapi()` override): errors are
  `application/problem+json`, and the 422 body FastAPI documents for every route is removed
  because the services answer validation errors with the shared problem document.
- Pydantic (`petportal_service/json_schema.py`): optional fields are not nullable and titles are
  dropped, so the four documents merge.
- ASP.NET (`ProblemDocumentTransformer`, an `IOpenApiDocumentTransformer`): one `ProblemDetails`
  schema with `code` and `errors`.
- Fastify (`hoistNamedSchemas`, the swagger `transformObject` option): titled TypeBox schemas
  become components, and tagged unions get their discriminator mapping, which Ajv refuses at
  runtime.

## Gates

- `make contract` = `make openapi` + `make client`. `make contract-check` regenerates and fails if
  any document or generated file differs from what is committed; it is part of `make check`, so the
  pre-push hook runs it.
- During `make up`, dev-only watchers export the api's document when its source changes
  (`openapi-watch`), merge the documents (`merge-watch`) and regenerate the client
  (`client-watch`), so the dev app on 7401 sees new endpoints without a manual step.
- `pnpm lint` (part of `make check`) fails when frontend code copies all values of an api enum
  (`scripts/check-contract-copies.mjs`), and ESLint rejects type declarations outside `.types.ts`
  files.
