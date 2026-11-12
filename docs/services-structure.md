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
├── services.slnx                    # the libraries and both .NET services, one IDE window
│
├── libraries/                       # code the services share; one folder per library, src/ + tests/
│   ├── Libraries.slnx
│   ├── coverage.sh                  # coverage of the .NET libraries over every .NET test
│   ├── PetPortal.Messaging.Abstractions/  # no refs, no packages: CloudEvents envelope and parser,
│   │                                      #   outbox message, processed-event log, IIntegrationEventProcessor
│   ├── PetPortal.Messaging.Kafka/         # → Abstractions, Hosting: consumer, outbox relay and publisher,
│   │                                      #   topic setup, Kafka health check, outbox EF configurations
│   ├── PetPortal.Hosting/                 # no refs: migrator, database setup and health check, JWT key, diagnostics
│   ├── PetPortal.Hosting.AspNetCore/      # → Hosting: ServiceHost, health endpoints and probe, OpenTelemetry,
│   │                                      #   service JWT auth, AddServiceApi/MapServiceApi, AddServiceControllers/
│   │                                      #   UseServiceApi for MVC controllers, OpenAPI transformers,
│   │                                      #   ProblemExceptionHandler with the common problems, build-time document hook
│   ├── PetPortal.Testing.Architecture/    # shared architecture test bases (CodeRuleTests, ServiceLayerTests)
│   ├── PetPortal.Testing.Integration/     # Kafka and HTTP helpers for the integration tests: Eventually,
│   │                                      #   CloudEventProducer, TopicListener, ServiceClient
│   └── petportal-service/                 # Python: FastAPI app base, auth, errors, Kafka loop and projection,
│                                          #   health, telemetry, generated contract models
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
│   │       ├── Controllers/         # MVC controllers (campaigns: Endpoints/, minimal API)
│   │       ├── Routing/             # route templates and operation ids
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
├── portal/                          # TypeScript, Fastify: the main api (own Dockerfile and context)
└── gateway/                         # nginx entry point; merge-openapi.sh joins the five documents into openapi.json
```

## Dependency rule

```
Api ──────────► Application ──► Domain
 │                  ▲   │
 └─► Infrastructure ┘   └──► Contracts   (Contracts depends on nothing)
Api ──► Contracts
```

Each service layer may also reference the libraries of its layer, and only those:

```
<Svc>.Application    ──► PetPortal.Messaging.Abstractions
<Svc>.Infrastructure ──► PetPortal.Hosting, PetPortal.Messaging.Kafka
<Svc>.Api            ──► PetPortal.Hosting.AspNetCore
```

Domain and Contracts of a service still reference nothing, so the two domain exception types stay
in each service. The libraries know no service: they take the service's `DbContext` as a type
parameter (constrained to `IMessagingDbContext`), its topics and relay lock as a `MessagingTopology`,
and its trace source and metric prefix as a `ServiceDiagnostics`. A service wires them with
`AddServiceDatabase<TDbContext>`, `AddKafkaMessaging<TDbContext>` and `AddServiceTelemetry`.

`<Svc>.ArchitectureTests` (two one-line classes deriving from `ServiceLayerTests` and `CodeRuleTests`
in `PetPortal.Testing.Architecture`) reads every `.csproj` and the compiled assemblies and fails when:

- a source project references a project the rule does not allow (including a library of another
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
- Each .NET library has unit tests in its `tests/`; their Kafka and Postgres paths run inside the two
  services' integration tests, so `libraries/coverage.sh` measures them over `services.slnx`
  (minimum 85%; the services keep 90%). `PetPortal.Testing.Architecture.Tests` checks which library
  may reference which.

## Events

- **Published** integration events + HTTP DTOs live in `Contracts`. Application references it to
  write outbox payloads. Each published family has one constants class with its topic, source and
  event types (`InvoiceEvents`, `CampaignEvents`).
- **Consumed** events from other services are not in `Contracts`. They are Application-internal
  types in `Application/IntegrationEvents/` (and the feature folder that handles them), parsed from
  the CloudEvents envelope there. Campaigns reads `petportal.invoice.issued.v1` with its own
  `InvoiceEventData`, not with `Billing.Contracts`.

## OpenAPI

Every service publishes the same `ProblemDetails`, `FieldError` and `bearerAuth` components
(ADR 0029); `PetPortal.Hosting.AspNetCore` adds them for billing and campaigns with
`AddServiceProblemDetails` and `AddServiceOpenApi`. `make openapi-gateway` merges the five
documents into `services/gateway/openapi.json` and fails on a clash.

`dotnet build` of `<Svc>.Api` writes `services/<svc>/openapi.json`
(Microsoft.Extensions.ApiDescription.Server). During that run the app gets placeholder settings and
no hosted services (`OpenApi/BuildTimeDocument.cs`), so it never connects to a database or broker.
The Docker build skips the step. An integration test fails when the file differs from the document
the running service serves.

## Conventions

- Layout: `services/<name>/{src,tests}` and `services/libraries/<Library>/{src,tests}`, one `.slnx`
  per service, `libraries/Libraries.slnx` and `services/services.slnx`.
- Shared build config in `services/`: `Directory.Build.props`, `Directory.Packages.props` (CPM),
  `global.json`, `.editorconfig`.
- Api: billing has MVC controllers in `Controllers/` (`[ApiController]`, `ActionResult<T>`, route
  templates and operation ids as constants in `Routing/`); campaigns has minimal API endpoints in
  `Endpoints/` with `TypedResults`. Both answer errors as ProblemDetails and have
  `Properties/launchSettings.json` (billing on 7441, campaigns on 7442), `appsettings.Development.json`
  with an own `<svc>_dev` database on the stack's Postgres and no Kafka.
- Namespaces = project name + folder path. One public type per file. File-scoped namespaces.
- Microsoft packages first; no third-party libraries beyond those already in the repo.
