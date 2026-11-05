# 0029. One gateway, one error format, one merged contract

Date: 2026-11-05

## Status

Accepted. Builds on ADR 0028 (generated web contract); replaces the routing in the web image
described in ADR 0016 and ADR 0018.

## Context

The web image's nginx served the built app and also proxied `/api/` and the four service
prefixes, and the Vite dev server repeated the same five proxies. The web app generated five
clients, one per service document, set each one's base URL from `window.location` in a loop, and
read three error bodies: `{ error: { code, message, details } }` from the api, `{ error: { code,
message } }` from the Python services and ASP.NET problem details with a dictionary of field
errors from the .NET services.

## Decision

- **A gateway container is the single entry point** (`services/gateway`). It routes `/api/v1/`
  and `/socket.io/` to the api, `/api/billing/`, `/api/campaigns/`, `/api/insights/` and
  `/api/documents/` to their services, `/api/openapi.json` to the merged document and everything
  else to the web container, which only serves the built files. Upstreams are resolved per
  request, so the gateway starts before the services. Compose publishes the gateway on
  `WEB_PORT`; the dev app has its own gateway (`gateway-dev`, in front of `api-dev`) and Vite
  proxies `/api` and `/socket.io` to it; the e2e stacks, the kind cluster (the ingress points at
  the gateway) and the Podman pod run it the same way.
- **One error format: RFC 9457 problem details** (the successor of RFC 7807). Every service
  answers errors with `application/problem+json` and the body `type` (`about:blank`), `title`
  (the status phrase), `status`, `detail` (the message a person reads), `code` (a machine code
  per status, the same in every service) and optional `errors`, a list of `{ path, message }`.
  Each service publishes the same `ProblemDetails` and `FieldError` components and the same
  `bearerAuth` scheme: the api from TypeBox, the .NET services from `PetPortal.Hosting.AspNetCore`
  (`ProblemShape`, `Problem`, `ProblemDocumentTransformer`), the Python services from
  `petportal-service`.
- **One merged contract.** `make openapi-gateway` joins the five documents with Redocly
  (`services/gateway/merge-openapi.sh`, pinned image) into `services/gateway/openapi.json`. The
  join fails when two services publish the same path or operation id, or one schema name with
  different content, so the shared components must stay identical. Health endpoints are not
  in the documents. The web app generates one client from the merged document.

## Consequences

- The browser talks to one origin in every environment; no frontend code knows where a service
  runs.
- A service that changes its error shape or reuses another service's schema name breaks
  `make contract-check` before it can be pushed.
- The insights record candidates have their own schema names (`ExtractedWeight`, ...), and their
  optional fields are left out rather than null, so the vet import sends a candidate as the
  create-record body unchanged.
