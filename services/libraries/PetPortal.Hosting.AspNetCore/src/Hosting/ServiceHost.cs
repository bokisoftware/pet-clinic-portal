using PetPortal.Hosting.AspNetCore.Health;
using PetPortal.Hosting.AspNetCore.OpenApi;

namespace PetPortal.Hosting.AspNetCore.Hosting;

public static class ServiceHost
{
    public const string HttpPortsVariable = "ASPNETCORE_HTTP_PORTS";

    public static Task<int> ProbeAsync() => HealthProbe.RunAsync(HealthProbe.TargetFor(Environment.GetEnvironmentVariable(HttpPortsVariable)));

    public static WebApplicationBuilder CreateBuilder(string[] args, string connectionStringName)
    {
        var builder = WebApplication.CreateBuilder(args).WithPlaceholderSettings(connectionStringName);
        builder.Logging.ClearProviders();
        builder.Logging.AddJsonConsole(options =>
        {
            options.IncludeScopes = true;
            options.UseUtcTimestamp = true;
            options.TimestampFormat = "yyyy-MM-ddTHH:mm:ss.fffZ";
        });
        return builder;
    }
}
