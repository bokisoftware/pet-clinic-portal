using Billing.Api.Application;
using Billing.Api.Http;
using Billing.Api.Infrastructure;
using Billing.Api.Infrastructure.Hosting;
using Billing.Api.Infrastructure.Telemetry;

if (HealthProbe.IsRequested(args))
{
    return await HealthProbe.RunAsync(HealthProbe.TargetFor(Environment.GetEnvironmentVariable("ASPNETCORE_HTTP_PORTS")));
}

var builder = WebApplication.CreateBuilder(args);

builder.Logging.ClearProviders();
builder.Logging.AddJsonConsole(options =>
{
    options.IncludeScopes = true;
    options.UseUtcTimestamp = true;
    options.TimestampFormat = "yyyy-MM-ddTHH:mm:ss.fffZ";
});

builder.AddBillingTelemetry();
builder.Services
    .AddBillingApplication(builder.Configuration)
    .AddBillingInfrastructure(builder.Configuration)
    .AddBillingHttp(builder.Configuration);

var app = builder.Build();
app.UseBillingHttp();
await app.RunAsync();
return 0;

public partial class Program;
