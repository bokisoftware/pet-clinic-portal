using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Npgsql;
using OpenTelemetry;
using OpenTelemetry.Exporter;
using OpenTelemetry.Metrics;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;
using PetPortal.BuildingBlocks.Infrastructure.Persistence;
using PetPortal.BuildingBlocks.Infrastructure.Telemetry;

namespace PetPortal.BuildingBlocks.Api.Telemetry;

public static class ServiceTelemetry
{
    public const string EndpointVariable = "OTEL_EXPORTER_OTLP_ENDPOINT";
    public const string ServiceNameVariable = "OTEL_SERVICE_NAME";
    public const string ProtocolVariable = "OTEL_EXPORTER_OTLP_PROTOCOL";

    public static bool IsEnabled(IConfiguration configuration) =>
        !string.IsNullOrWhiteSpace(configuration?[EndpointVariable]);

    public static string ServiceName(IConfiguration configuration, string defaultServiceName) =>
        configuration?[ServiceNameVariable] is { Length: > 0 } name && !string.IsNullOrWhiteSpace(name) ? name.Trim() : defaultServiceName;

    public static OtlpExportProtocol Protocol(IConfiguration configuration) =>
        string.Equals(configuration?[ProtocolVariable]?.Trim(), "grpc", StringComparison.OrdinalIgnoreCase)
            ? OtlpExportProtocol.Grpc
            : OtlpExportProtocol.HttpProtobuf;

    public static bool IsTracedRequest(HttpContext context) =>
        context?.Request.Path.Value?.EndsWith("/health", StringComparison.OrdinalIgnoreCase) != true;

    public static IHostApplicationBuilder AddServiceTelemetry<TDbContext>(this IHostApplicationBuilder builder, ServiceDiagnostics diagnostics)
        where TDbContext : DbContext, IMessagingDbContext
    {
        ArgumentNullException.ThrowIfNull(builder);
        ArgumentNullException.ThrowIfNull(diagnostics);
        builder.Services.TryAddSingleton(diagnostics);
        var configuration = builder.Configuration;
        if (!IsEnabled(configuration))
        {
            return builder;
        }

        builder.Logging.AddOpenTelemetry(logging =>
        {
            logging.IncludeScopes = true;
            logging.IncludeFormattedMessage = true;
        });
        builder.Services.AddSingleton<OutboxBacklogGauge<TDbContext>>();
        builder.Services.AddOpenTelemetry()
            .ConfigureResource(resource => resource.AddService(ServiceName(configuration, diagnostics.ServiceName)))
            .WithTracing(tracing => tracing
                .AddSource(diagnostics.SourceName)
                .AddAspNetCoreInstrumentation(options => options.Filter = IsTracedRequest)
                .AddHttpClientInstrumentation()
                .AddNpgsql())
            .WithMetrics(metrics => metrics
                .AddMeter(diagnostics.SourceName)
                .AddRuntimeInstrumentation()
                .AddAspNetCoreInstrumentation()
                .AddHttpClientInstrumentation()
                .AddInstrumentation(services => services.GetRequiredService<OutboxBacklogGauge<TDbContext>>()))
            .UseOtlpExporter(Protocol(configuration), new Uri(configuration[EndpointVariable]!.Trim()));
        return builder;
    }
}
