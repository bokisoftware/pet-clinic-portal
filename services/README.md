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
│   ├── PetPortal.Primitives/              # no refs, no packages: the exception types and caller role
│   │                                      #   every service's Domain and Application use
│   ├── PetPortal.Messaging.Abstractions/  # no refs, no packages: CloudEvents envelope and parser,
│   │                                      #   outbox message, processed-event log, IIntegrationEventProcessor
│   ├── PetPortal.Messaging.Kafka/         # → Abstractions, Hosting: consumer, outbox relay and publisher,
│   │                                      #   topic setup, Kafka health check, outbox EF configurations
│   ├── PetPortal.Hosting/                 # no refs: migrator, database setup and health check, JWT key, diagnostics
│   ├── PetPortal.Hosting.AspNetCore/      # → Hosting: ServiceHost, health endpoints and probe, OpenTelemetry,
│   │                                      #   service JWT auth, AddServiceApi, AddServiceControllers/
│   │                                      #   UseServiceApi for MVC controllers, OpenAPI transformers,
│   │                                      #   ProblemExceptionHandler with the common problems, build-time document hook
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
│   │   ├── Billing.Core/            # entities, rules and use cases; no EF Core, no ASP.NET
│   │   │   ├── Entities/            # Invoice, PriceList, BillableRecord and their value objects
│   │   │   ├── Interfaces/          # repositories, the store, queries, the number allocator
│   │   │   ├── Services/            # use cases, event handlers, calculators
│   │   │   ├── Models/              # commands, filters, results, options
│   │   │   ├── Dtos/                # HTTP requests and responses, published event payloads
│   │   │   ├── Constants/
│   │   │   └── DependencyInjection.cs
│   │   ├── Billing.Infrastructure/  # → Core (EF Core, Kafka)
│   │   │   ├── Data/                # BillingDbContext, Config/, Migrations/, Repositories/
│   │   │   ├── Messaging/           # Kafka consumer, outbox relay and publisher
│   │   │   ├── Hosting/             # hosted workers
│   │   │   ├── Telemetry/
│   │   │   └── DependencyInjection.cs
│   │   └── Billing.Api/             # → Core, Infrastructure (composition root)
│   │       ├── Controllers/
│   │       ├── Routing/             # route templates and operation ids
│   │       ├── Auth/
│   │       ├── Errors/              # exceptions → ProblemDetails
│   │       ├── Mapping/             # entities → DTOs
│   │       ├── OpenApi/
│   │       ├── DependencyInjection.cs
│   │       └── Program.cs
│   └── tests/
│       ├── Billing.Core.Tests/             # unit, no containers
│       ├── Billing.Infrastructure.Tests/   # unit, no containers
│       ├── Billing.Api.Tests/              # unit, no containers
│       └── Billing.Api.IntegrationTests/   # WebApplicationFactory<Program> + real Postgres and Kafka (Docker)
│
├── campaigns/                       # same shape as billing/
│   ├── Campaigns.slnx
│   ├── Dockerfile
│   ├── src/  (Core, Infrastructure, Api)
│   └── tests/
│
├── documents/                       # Python
├── insights/                        # Python
├── portal/                          # TypeScript, Fastify: the main api (own Dockerfile and context)
└── gateway/                         # nginx entry point; merge-openapi.sh joins the five documents into openapi.json
```

## Dependency rule

The layout follows Microsoft's eShopOnWeb reference application: one Core project, one
Infrastructure project, one web project.

```
Api ──► Infrastructure ──► Core
Api ──────────────────────► Core
```

`<Svc>.Core` references `PetPortal.Primitives` and `PetPortal.Messaging.Abstractions` and no
framework beyond the dependency-injection and options abstractions. `<Svc>.Infrastructure`
references `PetPortal.Hosting` and `PetPortal.Messaging.Kafka`; `<Svc>.Api` references
`PetPortal.Hosting.AspNetCore`. The libraries know no service: they take the service's `DbContext`
as a type parameter (constrained to `IMessagingDbContext`), its topics and relay lock as a
`MessagingTopology`, and its trace source and metric prefix as a `ServiceDiagnostics`. A service
wires them with `AddServiceDatabase<TDbContext>`, `AddKafkaMessaging<TDbContext>` and
`AddServiceTelemetry`.

Namespaces follow the folder, so a type in `Billing.Core/Services/` is in `Billing.Core.Services`.
The unit-test projects use the same folder names as the project they test.

## Tests

- One `*.Tests` unit-test project per src project with logic; it references only that project.
  Small helpers shared between test projects are linked as source files, not referenced.
- Anything needing Docker/containers goes in `*.Api.IntegrationTests` only, so unit tests always run
  without Docker.
- Each .NET library has unit tests in its `tests/`; their Kafka and Postgres paths run inside the two
  services' integration tests, so `libraries/coverage.sh` measures them over `services.slnx`
  (minimum 85%; the services keep 90%).

## Events

- **Published** integration events + HTTP DTOs live in `Contracts`. Application references it to
  write outbox payloads. Each published family has one constants class with its topic, source and
  event types (`InvoiceEvents`, `CampaignEvents`).
- **Consumed** events from other services are not in `Contracts`. They are Application-internal
  types in `Application/IntegrationEvents/` (and the feature folder that handles them), parsed from
  the CloudEvents envelope there. Campaigns reads `petportal.invoice.issued.v1` with its own
  `InvoiceEventData`, not with `Billing.Core`.

## OpenAPI

Every service publishes the same `ProblemDetails`, `FieldError` and `bearerAuth` components; `PetPortal.Hosting.AspNetCore` adds them for billing and campaigns with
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
- Api: both services have MVC controllers in `Controllers/` (`[ApiController]`, `ActionResult<T>`,
  route templates and operation ids as constants in `Routing/`). A controller action binds the
  request, calls one Application service and maps the result; rules, access checks and validation
  live in the Application and Domain layers. Both answer errors as ProblemDetails and have
  `Properties/launchSettings.json` (billing on 7441, campaigns on 7442), `appsettings.Development.json`
  with an own `<svc>_dev` database on the stack's Postgres and no Kafka.
- Namespaces = project name + folder path. One public type per file. File-scoped namespaces.
- Microsoft packages first; no third-party libraries beyond those already in the repo.
