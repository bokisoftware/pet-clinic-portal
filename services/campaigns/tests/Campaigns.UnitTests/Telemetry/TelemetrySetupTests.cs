using System.Diagnostics;
using Campaigns.Api.Infrastructure.Telemetry;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using OpenTelemetry;
using OpenTelemetry.Exporter;
using OpenTelemetry.Trace;

namespace Campaigns.UnitTests.Telemetry;

public sealed class TelemetrySetupTests
{
    private static IConfiguration Configuration(params (string Key, string Value)[] settings) =>
        new ConfigurationBuilder()
            .AddInMemoryCollection(settings.Select(setting => KeyValuePair.Create<string, string?>(setting.Key, setting.Value)))
            .Build();

    private static HostApplicationBuilder Builder(params (string Key, string Value)[] settings)
    {
        var builder = Host.CreateEmptyApplicationBuilder(new HostApplicationBuilderSettings());
        builder.Configuration.AddConfiguration(Configuration(settings));
        builder.Services.AddLogging();
        return builder;
    }

    [Fact]
    public void Telemetry_is_off_without_an_otlp_endpoint()
    {
        var builder = Builder((CampaignsTelemetry.EndpointVariable, " "));

        builder.AddCampaignsTelemetry();

        using var services = builder.Services.BuildServiceProvider();
        services.GetService<TracerProvider>().ShouldBeNull();
        services.GetService<OutboxBacklogGauge>().ShouldBeNull();
    }

    [Fact]
    public void Settings_follow_the_standard_variables_with_campaigns_defaults()
    {
        CampaignsTelemetry.ServiceName(Configuration()).ShouldBe("campaigns");
        CampaignsTelemetry.ServiceName(Configuration((CampaignsTelemetry.ServiceNameVariable, " campaigns-eu "))).ShouldBe("campaigns-eu");
        CampaignsTelemetry.Protocol(Configuration()).ShouldBe(OtlpExportProtocol.HttpProtobuf);
        CampaignsTelemetry.Protocol(Configuration((CampaignsTelemetry.ProtocolVariable, "grpc"))).ShouldBe(OtlpExportProtocol.Grpc);
        CampaignsTelemetry.Protocol(Configuration((CampaignsTelemetry.ProtocolVariable, "http/protobuf"))).ShouldBe(OtlpExportProtocol.HttpProtobuf);
    }

    [Theory]
    [InlineData("/health", false)]
    [InlineData("/api/campaigns/health", false)]
    [InlineData("/api/campaigns/v1/campaigns", true)]
    public void Health_probes_are_not_traced(string path, bool traced)
    {
        var context = new DefaultHttpContext();
        context.Request.Path = path;

        CampaignsTelemetry.IsTracedRequest(context).ShouldBe(traced);
    }

    [Fact]
    public void With_an_endpoint_campaigns_spans_are_exported_with_the_service_name()
    {
        var exported = new List<Activity>();
        var builder = Builder((CampaignsTelemetry.EndpointVariable, "http://127.0.0.1:9"), ("OTEL_EXPORTER_OTLP_TIMEOUT", "200"));
        builder.AddCampaignsTelemetry();
        builder.Services.ConfigureOpenTelemetryTracerProvider(tracing => tracing.AddInMemoryExporter(exported));
        using var app = builder.Build();

        var tracerProvider = app.Services.GetRequiredService<TracerProvider>();
        using (CampaignsTelemetry.ActivitySource.StartActivity("unit of work"))
        {
        }

        tracerProvider.ForceFlush();
        exported.ShouldContain(activity => activity.DisplayName == "unit of work");
        tracerProvider.GetResource().Attributes.ShouldContain(KeyValuePair.Create<string, object>("service.name", "campaigns"));
        app.Services.GetRequiredService<OutboxBacklogGauge>().CountPending().ShouldBeNull();
    }
}
