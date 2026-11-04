using Billing.Api;
using Billing.Application;
using Billing.Infrastructure;
using Billing.Infrastructure.Persistence;
using Billing.Infrastructure.Telemetry;
using PetPortal.BuildingBlocks.Api.Health;
using PetPortal.BuildingBlocks.Api.OpenApi;
using PetPortal.BuildingBlocks.Api.Telemetry;

if (HealthProbe.IsRequested(args))
{
    return await HealthProbe.RunAsync(HealthProbe.TargetFor(Environment.GetEnvironmentVariable("ASPNETCORE_HTTP_PORTS")));
}

var builder = WebApplication.CreateBuilder(args).WithPlaceholderSettings(BillingDbContext.ConnectionStringName);

builder.Logging.ClearProviders();
builder.Logging.AddJsonConsole(options =>
{
    options.IncludeScopes = true;
    options.UseUtcTimestamp = true;
    options.TimestampFormat = "yyyy-MM-ddTHH:mm:ss.fffZ";
});

builder.AddServiceTelemetry<BillingDbContext>(BillingDiagnostics.Instance);
builder.Services
    .AddBillingApplication(builder.Configuration)
    .AddBillingInfrastructure(builder.Configuration)
    .AddBillingApi(builder.Configuration);

builder.WithoutHostedServicesWhileGenerating();

var app = builder.Build();
app.UseBillingApi();
await app.RunAsync();
return 0;

public partial class Program;
