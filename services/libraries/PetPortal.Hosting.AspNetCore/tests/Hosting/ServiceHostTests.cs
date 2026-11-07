using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Console;
using Microsoft.Extensions.Options;
using PetPortal.Hosting.AspNetCore.Hosting;

namespace PetPortal.Hosting.AspNetCore.Tests.Hosting;

public sealed class ServiceHostTests
{
    [Fact]
    public void Services_log_json_with_utc_timestamps()
    {
        var builder = ServiceHost.CreateBuilder([], "Tests");

        using var app = builder.Build();
        var options = app.Services.GetRequiredService<IOptions<JsonConsoleFormatterOptions>>().Value;
        options.UseUtcTimestamp.ShouldBeTrue();
        options.IncludeScopes.ShouldBeTrue();
        options.TimestampFormat.ShouldBe("yyyy-MM-ddTHH:mm:ss.fffZ");
    }

    [Fact]
    public async Task The_probe_fails_when_nothing_listens_on_the_port()
    {
        Environment.SetEnvironmentVariable(ServiceHost.HttpPortsVariable, "1");
        try
        {
            (await ServiceHost.ProbeAsync()).ShouldBe(1);
        }
        finally
        {
            Environment.SetEnvironmentVariable(ServiceHost.HttpPortsVariable, null);
        }
    }
}
