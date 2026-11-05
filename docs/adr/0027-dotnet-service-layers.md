# 0027. Five layer projects per .NET service, shared build config in services/

Date: 2026-11-04

## Status

Accepted. Changes the project layout of ADR 0016 (billing) and ADR 0026 (campaigns); what the
services do is unchanged.

## Context

Billing and campaigns were each one `*.Api` project holding domain, application, infrastructure and
HTTP code in folders, with one unit-test and one integration-test project. Nothing stopped a layer
from using another: campaigns' use cases ran EF Core queries through `DbSet<>` properties, its
service-token code used the HTTP layer's signing key, and its HTTP DTOs embedded domain types. Each
service also carried its own copy of `Directory.Build.props`, `Directory.Packages.props`,
`.editorconfig`, the coverage settings and the tool manifest.

## Decision

- **Five projects per service**: `Domain`, `Application`, `Infrastructure`, `Contracts` and `Api`,
  with the references `Api → Application, Infrastructure, Contracts`, `Infrastructure →
  Application`, `Application → Domain, Contracts`, and none from `Domain` or `Contracts`. The full
  tree, the rules and the conventions are in [services-structure.md](../services-structure.md).
- **Contracts hold what other services may depend on**: HTTP DTOs and the published events, with
  one constants class per event family (`InvoiceEvents`, `CampaignEvents`). Consumed events stay
  Application-internal; campaigns keeps its own `InvoiceEventData`.
- **Persistence behind interfaces in both services**: a unit-of-work store with one repository per
  aggregate plus a query interface for read models (`IInvoiceQueries`, `ICampaignStatsQueries`).
  EF Core is referenced by Infrastructure only.
- **Tests per layer**: one unit-test project per src project that references only that project,
  Docker only in `*.Api.IntegrationTests`, and `*.ArchitectureTests` that enforce the references,
  one top-level type per file and no comments. `IDE0130` makes namespaces follow folders.
- **One build config** in `services/` (`global.json`, CPM, `.editorconfig`, coverage settings, tool
  manifest, `.dockerignore`), with `services/` as the image build context and `services.slnx`
  opening both services.
- **Shared code in `services/libraries/`**, one folder per library named for what it does, not for
  a layer or a language: `PetPortal.Messaging.Abstractions` (CloudEvents parsing, outbox and
  processed-event types), `PetPortal.Messaging.Kafka` (consumer, relay, publisher), `PetPortal.Hosting`
  (migrator, database setup, health, JWT key, diagnostics), `PetPortal.Hosting.AspNetCore` (health
  endpoints, telemetry, OpenAPI) and `PetPortal.Testing.Architecture` (the architecture test bases),
  next to the Python `petportal-service`. Application references Messaging.Abstractions,
  Infrastructure references Hosting and Messaging.Kafka, Api references Hosting.AspNetCore; the
  libraries are generic over the service's `DbContext` and take topics, relay lock and trace source
  as values.
- **`openapi.json` is a build output** of each `Api` project, compared to the served document by an
  integration test.

## Consequences

- The HTTP API, the event payloads, the database schemas and the migration history are unchanged;
  `openapi.json` and the generated frontend clients are equal to before. Only the CLR type names
  inside the EF model snapshots changed.
- What the two services still have in common is a handful of small files that name the service
  (diagnostics, route prefix, design-time factory, auth wiring) and the two domain exceptions, which
  stay per service because Domain references nothing.
- The Kafka partition settings are `Kafka:TopicPartitions` and `Kafka:TopicReplicationFactor` in both
  services (they were `Kafka:BillingTopicPartitions` and `Kafka:CampaignsTopicPartitions`; nothing set
  them). Log categories of the shared workers start with `PetPortal.Messaging.Kafka` and
  `PetPortal.Hosting`; the messages, event
  ids, activity sources, metric names and relay locks are unchanged.
