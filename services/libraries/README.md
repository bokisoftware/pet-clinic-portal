# Libraries

The code the services share. Each library sits in its own folder with `src/` and `tests/`; the
name says the language: .NET libraries are PascalCase with dots and have a `.csproj`, the Python
library is kebab-case with a `pyproject.toml`. Layout and layer rules:
[services/README.md](../../services/README.md).

| Library | Holds | Used by |
|---|---|---|
| `PetPortal.Messaging.Abstractions` | CloudEvents envelope and parser, `OutgoingCloudEvent<T>`, `OutboxMessage`, `TraceParent`, `ProcessedEvent`, `IProcessedEventLog`, `IIntegrationEventProcessor`; no packages | `<Svc>.Application` |
| `PetPortal.Hosting` | `DatabaseMigrator<TDbContext>`, `AddServiceDatabase`, the database health check, `PostgresDatabase`, `JwtSigningKey`, `ServiceDiagnostics`, retry backoff | `<Svc>.Infrastructure` |
| `PetPortal.Messaging.Kafka` | `KafkaConsumerWorker`, `OutboxRelayWorker<TDbContext>`, `KafkaOutboxPublisher`, `KafkaTopicProvisioner`, the Kafka health check, the EF configurations of the outbox and processed-event tables, `KafkaTraceContext`, `OutboxBacklogGauge<TDbContext>`; `AddKafkaMessaging` | `<Svc>.Infrastructure` |
| `PetPortal.Hosting.AspNetCore` | `/health` endpoints and the image's `--health` probe, `AddServiceTelemetry`, problem details (`AddServiceProblemDetails`, `Problem`, `ProducesProblems`), `AddServiceOpenApi` with the bearer, problem and query-enum transformers, `BuildTimeDocument` | `<Svc>.Api` |
| `PetPortal.Testing.Architecture` | `CodeRuleTests` (no comments, one top-level type per file) and `ServiceLayerTests` (project and assembly references of a service) | `<Svc>.ArchitectureTests` |
| `petportal-service` | the FastAPI app base, settings, auth, health, telemetry and Kafka code of the Python services | insights, documents |

What a .NET service supplies:

- a `DbContext` that implements `IMessagingDbContext` (its `outbox_messages` and `processed_events`
  tables),
- a `MessagingTopology` (consumed topics, published topic, advisory-lock name of the relay),
- a `ServiceDiagnostics` (activity source and meter name, `<service>.outbox.backlog` gauge),
- an `IIntegrationEventProcessor` for the consumed events.

## Test

```sh
dotnet test Libraries.slnx
./coverage.sh
```

The unit tests need no Docker. The consumer, relay and migrator also run inside the billing and
campaigns integration tests, so `coverage.sh` measures the .NET libraries over `../services.slnx`
(which needs Docker) and fails below `MIN_LINE_COVERAGE` (`make coverage` uses 85).
`PetPortal.Testing.Architecture.Tests` runs the code rules over every library and checks which
library may reference which.

## Why it is built this way

### Five layer projects per .NET service, shared build config in services/

- **Five projects per service**: `Domain`, `Application`, `Infrastructure`, `Contracts` and `Api`,
  with the references `Api → Application, Infrastructure, Contracts`, `Infrastructure →
  Application`, `Application → Domain, Contracts`, and none from `Domain` or `Contracts`. The full
  tree, the rules and the conventions are in [services-structure.md](../README.md).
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

What follows from it:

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
