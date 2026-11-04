using System.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using OpenTelemetry;
using OpenTelemetry.Exporter;
using OpenTelemetry.Trace;
using PetPortal.BuildingBlocks.Api.Telemetry;
using PetPortal.BuildingBlocks.Api.Tests.Support;
using PetPortal.BuildingBlocks.Infrastructure.Telemetry;

namespace PetPortal.BuildingBlocks.Api.Tests.Telemetry;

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
        var builder = Builder((ServiceTelemetry.EndpointVariable, " "));

        builder.AddServiceTelemetry<TestMessagingDbContext>(TestService.Diagnostics);

        using var services = builder.Services.BuildServiceProvider();
        services.GetService<TracerProvider>().ShouldBeNull();
        services.GetService<OutboxBacklogGauge<TestMessagingDbContext>>().ShouldBeNull();
    }

    [Fact]
    public void Settings_follow_the_standard_variables_with_the_service_defaults()
    {
        ServiceTelemetry.ServiceName(Configuration(), "tests").ShouldBe("tests");
        ServiceTelemetry.ServiceName(Configuration((ServiceTelemetry.ServiceNameVariable, " tests-eu ")), "tests").ShouldBe("tests-eu");
        ServiceTelemetry.Protocol(Configuration()).ShouldBe(OtlpExportProtocol.HttpProtobuf);
        ServiceTelemetry.Protocol(Configuration((ServiceTelemetry.ProtocolVariable, "grpc"))).ShouldBe(OtlpExportProtocol.Grpc);
        ServiceTelemetry.Protocol(Configuration((ServiceTelemetry.ProtocolVariable, "http/protobuf"))).ShouldBe(OtlpExportProtocol.HttpProtobuf);
    }

    [Theory]
    [InlineData("/health", false)]
    [InlineData("/api/tests/health", false)]
    [InlineData("/api/tests/items", true)]
    public void Health_probes_are_not_traced(string path, bool traced)
    {
        var context = new DefaultHttpContext();
        context.Request.Path = path;

        ServiceTelemetry.IsTracedRequest(context).ShouldBe(traced);
    }

    [Fact]
    public void With_an_endpoint_service_spans_are_exported_with_the_service_name()
    {
        var exported = new List<Activity>();
        var builder = Builder((ServiceTelemetry.EndpointVariable, "http://127.0.0.1:9"), ("OTEL_EXPORTER_OTLP_TIMEOUT", "200"));
        builder.AddServiceTelemetry<TestMessagingDbContext>(TestService.Diagnostics);
        builder.Services.ConfigureOpenTelemetryTracerProvider(tracing => tracing.AddInMemoryExporter(exported));
        using var app = builder.Build();

        var tracerProvider = app.Services.GetRequiredService<TracerProvider>();
        using (TestService.Diagnostics.ActivitySource.StartActivity("unit of work"))
        {
        }

        tracerProvider.ForceFlush();
        exported.ShouldContain(activity => activity.DisplayName == "unit of work");
        tracerProvider.GetResource().Attributes.ShouldContain(KeyValuePair.Create<string, object>("service.name", "tests"));
        app.Services.GetRequiredService<OutboxBacklogGauge<TestMessagingDbContext>>().CountPending().ShouldBeNull();
    }
}
