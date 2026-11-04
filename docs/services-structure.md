# Services structure

```
services/
├── global.json                      # SDK pin for all .NET services
├── Directory.Build.props            # TFM, nullable, warnings-as-errors, analyzers, test packages
├── Directory.Packages.props         # Central Package Management (all NuGet versions)
├── .editorconfig                    # root = true, shared by C# and Python
├── coverage.runsettings
├── .dockerignore                    # image build context = services/ (.NET and Python)
├── .config/
│   └── dotnet-tools.json            # dotnet-ef, reportgenerator
├── services.slnx                    # building blocks and both .NET services, one IDE window
│
├── building-blocks/                 # .NET code both services share
│   ├── BuildingBlocks.slnx
│   ├── coverage.sh                  # coverage of the shared code over every .NET test
│   ├── src/
│   │   ├── PetPortal.BuildingBlocks.Application/     # no refs, no packages: CloudEvents envelope and parser,
│   │   │                                             #   outbox message, processed-event log, IIntegrationEventProcessor
│   │   ├── PetPortal.BuildingBlocks.Infrastructure/  # → Application: Kafka consumer, outbox relay and publisher,
│   │   │                                             #   topic setup, migrator, health checks, Postgres options, JWT key
│   │   └── PetPortal.BuildingBlocks.Api/             # → Infrastructure: health endpoints and probe, OpenTelemetry setup,
│   │                                                 #   bearer OpenAPI transformer, build-time document hook
│   └── tests/
│       ├── PetPortal.BuildingBlocks.{Application,Infrastructure,Api}.Tests/
│       ├── PetPortal.BuildingBlocks.ArchitectureTests/
│       └── PetPortal.BuildingBlocks.Testing/        # shared architecture test bases (CodeRuleTests, ServiceLayerTests)
│
├── billing/
│   ├── Billing.slnx                 # this service only
│   ├── Dockerfile                   # build: context ./services, file billing/Dockerfile
│   ├── add-migration.sh
│   ├── coverage.sh
│   ├── openapi.json                 # generated on build by Billing.Api
│   ├── README.md
│   ├── src/
│   │   ├── Billing.Domain/          # no project refs, no packages
│   │   │   ├── Invoices/            # aggregates, value objects
│   │   │   ├── PriceLists/
│   │   │   ├── BillableRecords/
│   │   │   └── Clinics/
│   │   ├── Billing.Application/     # → Domain, Contracts (+ DI, Options, Logging abstractions)
│   │   │   ├── Invoices/            # use cases by feature: commands, queries, handlers, repo interfaces
│   │   │   ├── IntegrationEvents/   # consumed events, envelope parsing, processed-event log
│   │   │   ├── Outbox/
│   │   │   └── DependencyInjection.cs
│   │   ├── Billing.Infrastructure/  # → Application (EF Core, Kafka, external clients)
│   │   │   ├── Persistence/
│   │   │   │   ├── BillingDbContext.cs
│   │   │   │   ├── Configurations/
│   │   │   │   ├── Migrations/
│   │   │   │   └── Repositories/
│   │   │   ├── Messaging/           # Kafka consumer, outbox relay and publisher
│   │   │   ├── Hosting/             # hosted workers, migrator
│   │   │   ├── Health/
│   │   │   ├── Telemetry/
│   │   │   └── DependencyInjection.cs
│   │   ├── Billing.Contracts/       # no refs; NuGet package for other services
│   │   │   └── Invoices/            # HTTP DTOs + Events/ (published integration events)
│   │   └── Billing.Api/             # → Application, Infrastructure, Contracts (composition root)
│   │       ├── Endpoints/
│   │       ├── Auth/
│   │       ├── Errors/              # exceptions → ProblemDetails
│   │       ├── Mapping/             # domain → contract DTOs
│   │       ├── OpenApi/
│   │       ├── Health/              # the --health probe of the image
│   │       ├── Telemetry/           # OpenTelemetry setup
│   │       ├── Properties/launchSettings.json
│   │       ├── appsettings.json
│   │       ├── appsettings.Development.json
│   │       ├── DependencyInjection.cs
│   │       └── Program.cs
│   └── tests/
│       ├── Billing.Domain.Tests/           # unit, no containers
│       ├── Billing.Application.Tests/      # unit, no containers
│       ├── Billing.Infrastructure.Tests/   # unit, no containers (retry, Kafka logging, options validation, ...)
│       ├── Billing.Api.Tests/              # unit, no containers (exception mapping, auth, health, ...)
│       ├── Billing.Api.IntegrationTests/   # WebApplicationFactory<Program> + real deps (Docker)
│       └── Billing.ArchitectureTests/      # layer reference rules, code rules
│
├── campaigns/                       # same shape as billing/
│   ├── Campaigns.slnx
│   ├── Dockerfile
│   ├── src/  (Domain, Application, Infrastructure, Contracts, Api)
│   └── tests/
│
├── documents/                       # Python
├── insights/                        # Python
└── shared/                          # petportal-shared (Python)
```

## Dependency rule

```
Api ──────────► Application ──► Domain
 │                  ▲   │
 └─► Infrastructure ┘   └──► Contracts   (Contracts depends on nothing)
Api ──► Contracts
```

Each service layer may also reference the building block of the same layer, and only that one:

```
<Svc>.Application    ──► PetPortal.BuildingBlocks.Application
<Svc>.Infrastructure ──► PetPortal.BuildingBlocks.Infrastructure ──► PetPortal.BuildingBlocks.Application
<Svc>.Api            ──► PetPortal.BuildingBlocks.Api            ──► PetPortal.BuildingBlocks.Infrastructure
```

Domain and Contracts of a service still reference nothing, so the two domain exception types stay
in each service. The building blocks know no service: they take the service's `DbContext` as a type
parameter (constrained to `IMessagingDbContext`), its topics and relay lock as a `MessagingTopology`,
and its trace source and metric prefix as a `ServiceDiagnostics`. A service wires them with
`AddServiceDatabase<TDbContext>`, `AddKafkaMessaging<TDbContext>` and `AddServiceTelemetry<TDbContext>`.

`<Svc>.ArchitectureTests` (two one-line classes deriving from `ServiceLayerTests` and `CodeRuleTests`
in `PetPortal.BuildingBlocks.Testing`) reads every `.csproj` and the compiled assemblies and fails when:

- a source project references a project the rule does not allow (including a building block of another
  layer), or a sixth source project appears;
- Domain or Contracts take a package, or Domain references anything beyond the runtime;
- a unit-test project references anything but the project it tests;
- a project other than `<Svc>.Api.IntegrationTests` uses Testcontainers;
- a file declares more than one top-level type, or a source file holds a comment.

Namespaces follow the folder (`IDE0130` is an error), so a type in
`Billing.Application/Invoices/` is in `Billing.Application.Invoices`.

## Tests

- One `*.Tests` unit-test project per src project with logic; it references only that project.
  Small helpers shared between test projects are linked as source files, not referenced.
- Anything needing Docker/containers goes in `*.Api.IntegrationTests` only, so unit tests always run
  without Docker.
- The building blocks have unit tests per project; their Kafka and Postgres paths run inside the two
  services' integration tests, so `building-blocks/coverage.sh` measures them over `services.slnx`
  (minimum 85%; the services keep 90%).

## Events

- **Published** integration events + HTTP DTOs live in `Contracts`. Application references it to
  write outbox payloads. Each published family has one constants class with its topic, source and
  event types (`InvoiceEvents`, `CampaignEvents`).
- **Consumed** events from other services are not in `Contracts`. They are Application-internal
  types in `Application/IntegrationEvents/` (and the feature folder that handles them), parsed from
  the CloudEvents envelope there. Campaigns reads `petportal.invoice.issued.v1` with its own
  `InvoiceEventData`, not with `Billing.Contracts`.

## OpenAPI

`dotnet build` of `<Svc>.Api` writes `services/<svc>/openapi.json`
(Microsoft.Extensions.ApiDescription.Server). During that run the app gets placeholder settings and
no hosted services (`OpenApi/BuildTimeDocument.cs`), so it never connects to a database or broker.
The Docker build skips the step. An integration test fails when the file differs from the document
the running service serves.

## Conventions

- Layout: `services/<name>/{src,tests}`, one `.slnx` per service plus `services/services.slnx`.
- Shared build config in `services/`: `Directory.Build.props`, `Directory.Packages.props` (CPM),
  `global.json`, `.editorconfig`.
- Api: minimal API endpoints in `Endpoints/`, `TypedResults`, ProblemDetails,
  `Properties/launchSettings.json` (billing on 7441, campaigns on 7442), `appsettings.Development.json`
  with an own `<svc>_dev` database on the stack's Postgres and no Kafka.
- Namespaces = project name + folder path. One public type per file. File-scoped namespaces.
- Microsoft packages first; no third-party libraries beyond those already in the repo.
