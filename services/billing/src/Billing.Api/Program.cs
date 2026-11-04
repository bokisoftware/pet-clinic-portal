using Billing.Api.Application;
using Billing.Api.Http;
using Billing.Api.Http.OpenApi;
using Billing.Api.Infrastructure;
using Billing.Api.Infrastructure.Hosting;
using Billing.Api.Infrastructure.Telemetry;

if (HealthProbe.IsRequested(args))
{
    return await HealthProbe.RunAsync(HealthProbe.TargetFor(Environment.GetEnvironmentVariable("ASPNETCORE_HTTP_PORTS")));
}

var builder = WebApplication.CreateBuilder(OpenApiExport.HostArguments(args));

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
if (OpenApiExport.IsRequested(args))
{
    builder.Services.WithoutServerAndWorkers();
}

var app = builder.Build();
app.UseBillingHttp();
if (OpenApiExport.IsRequested(args))
{
    return await OpenApiExport.RunAsync(app, OpenApiExport.TargetFor(args), CancellationToken.None);
}

await app.RunAsync();
return 0;

public partial class Program;
