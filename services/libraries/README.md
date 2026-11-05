# Libraries

The code the services share. Each library sits in its own folder with `src/` and `tests/`; the
name says the language: .NET libraries are PascalCase with dots and have a `.csproj`, the Python
library is kebab-case with a `pyproject.toml`. Layout and layer rules:
[docs/services-structure.md](../../docs/services-structure.md).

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
