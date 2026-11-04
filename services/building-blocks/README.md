# .NET building blocks

The code billing and campaigns share, in three projects that mirror the service layers. A service
layer references the building block of the same layer and nothing else from here; the building
blocks reference no service. Layout and rules: [docs/services-structure.md](../../docs/services-structure.md).

| Project | Holds | Used by |
|---|---|---|
| `PetPortal.BuildingBlocks.Application` | `CloudEventEnvelope`, `CloudEventParser`, `OutgoingCloudEvent<T>`, `OutboxMessage`, `TraceParent`, `ProcessedEvent`, `IProcessedEventLog`, `IIntegrationEventProcessor` | `<Svc>.Application` |
| `PetPortal.BuildingBlocks.Infrastructure` | `KafkaConsumerWorker`, `OutboxRelayWorker<TDbContext>`, `KafkaOutboxPublisher`, `KafkaTopicProvisioner`, `DatabaseMigrator<TDbContext>`, health checks, `PostgresDatabase`, `JwtSigningKey`, `ServiceDiagnostics`, `KafkaTraceContext`, `OutboxBacklogGauge<TDbContext>`; `AddServiceDatabase` and `AddKafkaMessaging` | `<Svc>.Infrastructure` |
| `PetPortal.BuildingBlocks.Api` | `/health` endpoints and the image's `--health` probe, `AddServiceTelemetry`, the bearer OpenAPI transformer, `BuildTimeDocument` | `<Svc>.Api` |

What a service supplies:

- a `DbContext` that implements `IMessagingDbContext` (its `outbox_messages` and `processed_events`
  tables; the EF configurations come from here),
- a `MessagingTopology` (consumed topics, published topic, advisory-lock name of the relay),
- a `ServiceDiagnostics` (activity source and meter name, `<service>.outbox.backlog` gauge),
- an `IIntegrationEventProcessor` for the consumed events.

## Test

```sh
dotnet test BuildingBlocks.slnx
./coverage.sh
```

The unit tests need no Docker. The consumer, relay and migrator also run inside the billing and
campaigns integration tests, so `coverage.sh` measures this code over `../services.slnx` (which
needs Docker) and fails below `MIN_LINE_COVERAGE` (`make coverage` uses 85).

`PetPortal.BuildingBlocks.Testing` holds the architecture rules every `*.ArchitectureTests` project
runs: `CodeRuleTests` (no comments, one top-level type per file) and `ServiceLayerTests` (project and
assembly references of a service).
