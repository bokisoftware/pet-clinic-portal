using System.Diagnostics;
using Billing.Api.Infrastructure.Telemetry;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using OpenTelemetry;
using OpenTelemetry.Exporter;
using OpenTelemetry.Trace;

namespace Billing.UnitTests.Telemetry;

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
        var builder = Builder((BillingTelemetry.EndpointVariable, " "));

        builder.AddBillingTelemetry();

        using var services = builder.Services.BuildServiceProvider();
        services.GetService<TracerProvider>().ShouldBeNull();
        services.GetService<OutboxBacklogGauge>().ShouldBeNull();
    }

    [Fact]
    public void Settings_follow_the_standard_variables_with_billing_defaults()
    {
        BillingTelemetry.ServiceName(Configuration()).ShouldBe("billing");
        BillingTelemetry.ServiceName(Configuration((BillingTelemetry.ServiceNameVariable, " billing-eu "))).ShouldBe("billing-eu");
        BillingTelemetry.Protocol(Configuration()).ShouldBe(OtlpExportProtocol.HttpProtobuf);
        BillingTelemetry.Protocol(Configuration((BillingTelemetry.ProtocolVariable, "grpc"))).ShouldBe(OtlpExportProtocol.Grpc);
        BillingTelemetry.Protocol(Configuration((BillingTelemetry.ProtocolVariable, "http/protobuf"))).ShouldBe(OtlpExportProtocol.HttpProtobuf);
    }

    [Theory]
    [InlineData("/health", false)]
    [InlineData("/api/billing/health", false)]
    [InlineData("/api/billing/invoices", true)]
    public void Health_probes_are_not_traced(string path, bool traced)
    {
        var context = new DefaultHttpContext();
        context.Request.Path = path;

        BillingTelemetry.IsTracedRequest(context).ShouldBe(traced);
    }

    [Fact]
    public void With_an_endpoint_billing_spans_are_exported_with_the_service_name()
    {
        var exported = new List<Activity>();
        var builder = Builder((BillingTelemetry.EndpointVariable, "http://127.0.0.1:9"), ("OTEL_EXPORTER_OTLP_TIMEOUT", "200"));
        builder.AddBillingTelemetry();
        builder.Services.ConfigureOpenTelemetryTracerProvider(tracing => tracing.AddInMemoryExporter(exported));
        using var app = builder.Build();

        var tracerProvider = app.Services.GetRequiredService<TracerProvider>();
        using (BillingTelemetry.ActivitySource.StartActivity("unit of work"))
        {
        }

        tracerProvider.ForceFlush();
        exported.ShouldContain(activity => activity.DisplayName == "unit of work");
        tracerProvider.GetResource().Attributes.ShouldContain(KeyValuePair.Create<string, object>("service.name", "billing"));
        app.Services.GetRequiredService<OutboxBacklogGauge>().CountPending().ShouldBeNull();
    }
}
