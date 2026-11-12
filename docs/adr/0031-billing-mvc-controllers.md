# 0031. Billing serves its API from MVC controllers

Date: 2026-11-12

## Status

Accepted. Changes the HTTP layer of ADR 0016 and the Api convention of ADR 0027 for billing;
campaigns keeps minimal API endpoints.

## Context

`Billing.Api` mapped its eleven operations as minimal API handlers: three static classes in
`Endpoints/`, each with a `Map…Endpoints` method and private handler methods, with the policy,
operation id and tag set by chained calls at the mapping site.

## Decision

- **Three controllers** in `Billing.Api/Controllers/`: `InvoicesController`, `PriceListsController`
  and `SummariesController`, deriving from `BillingControllerBase`, which carries `[ApiController]`,
  the `/api/billing` route prefix and the five problem responses every operation documents.
- **Route templates and operation ids are constants** in `Routing/` (`ApiRoutes`, `OperationNames`),
  used by the `[Http*]` attributes. The policy is an `[Authorize]` attribute on each action.
- **Controllers stay thin**: bind, call the Application layer, map with `Mapping/`, return
  `ActionResult<T>`. Services used by most actions come through the constructor; one used by a
  single action is a `[FromServices]` parameter.
- **`PetPortal.Hosting.AspNetCore` carries the MVC setup** as `AddServiceControllers`: the same JSON
  options as the minimal APIs, no MVC model validation (the domain validates), and a request that
  cannot be bound answered in the service problem shape. `UseServiceApi` is the pipeline half of
  `MapServiceApi` for a service that maps controllers.

## Consequences

- Routes, methods, route constraints, policies, status codes, bodies, operation ids and tags are
  unchanged. `services/billing/openapi.json` holds the same content; only the order of its paths
  and tags follows the controllers now.
- The `detail` text of a 400 for a query value or body that cannot be read comes from MVC model
  binding instead of the minimal API binder. Status, `code` and the rest of the problem are the same.
- The `status` query enum of `listInvoices` is set by an operation transformer registered in
  `OpenApi/BillingOpenApi.cs`, since an action has no per-endpoint transformer.
