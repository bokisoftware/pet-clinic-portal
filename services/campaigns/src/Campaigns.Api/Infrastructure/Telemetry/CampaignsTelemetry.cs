using System.Diagnostics;
using Npgsql;
using OpenTelemetry;
using OpenTelemetry.Exporter;
using OpenTelemetry.Metrics;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;

namespace Campaigns.Api.Infrastructure.Telemetry;

public static class CampaignsTelemetry
{
    public const string SourceName = "Campaigns";
    public const string DefaultServiceName = "campaigns";
    public const string EndpointVariable = "OTEL_EXPORTER_OTLP_ENDPOINT";
    public const string ServiceNameVariable = "OTEL_SERVICE_NAME";
    public const string ProtocolVariable = "OTEL_EXPORTER_OTLP_PROTOCOL";

    public static readonly ActivitySource ActivitySource = new(SourceName);

    public static bool IsEnabled(IConfiguration configuration) =>
        !string.IsNullOrWhiteSpace(configuration?[EndpointVariable]);

    public static string ServiceName(IConfiguration configuration) =>
        configuration?[ServiceNameVariable] is { Length: > 0 } name && !string.IsNullOrWhiteSpace(name) ? name.Trim() : DefaultServiceName;

    public static OtlpExportProtocol Protocol(IConfiguration configuration) =>
        string.Equals(configuration?[ProtocolVariable]?.Trim(), "grpc", StringComparison.OrdinalIgnoreCase)
            ? OtlpExportProtocol.Grpc
            : OtlpExportProtocol.HttpProtobuf;

    public static bool IsTracedRequest(HttpContext context) =>
        context?.Request.Path.Value?.EndsWith("/health", StringComparison.OrdinalIgnoreCase) != true;

    public static IHostApplicationBuilder AddCampaignsTelemetry(this IHostApplicationBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);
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
        builder.Services.AddSingleton<OutboxBacklogGauge>();
        builder.Services.AddOpenTelemetry()
            .ConfigureResource(resource => resource.AddService(ServiceName(configuration)))
            .WithTracing(tracing => tracing
                .AddSource(SourceName)
                .AddAspNetCoreInstrumentation(options => options.Filter = IsTracedRequest)
                .AddHttpClientInstrumentation()
                .AddNpgsql())
            .WithMetrics(metrics => metrics
                .AddMeter(SourceName)
                .AddRuntimeInstrumentation()
                .AddAspNetCoreInstrumentation()
                .AddHttpClientInstrumentation()
                .AddInstrumentation(services => services.GetRequiredService<OutboxBacklogGauge>()))
            .UseOtlpExporter(Protocol(configuration), new Uri(configuration[EndpointVariable]!.Trim()));
        return builder;
    }
}
