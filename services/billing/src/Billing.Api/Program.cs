using Billing.Api;
using Billing.Application;
using Billing.Infrastructure;
using Billing.Infrastructure.Persistence;
using Billing.Infrastructure.Telemetry;
using PetPortal.Hosting.AspNetCore.Health;
using PetPortal.Hosting.AspNetCore.Hosting;
using PetPortal.Hosting.AspNetCore.OpenApi;
using PetPortal.Hosting.AspNetCore.Telemetry;

if (HealthProbe.IsRequested(args))
{
    return await ServiceHost.ProbeAsync();
}

var builder = ServiceHost.CreateBuilder(args, BillingDbContext.ConnectionStringName);

builder.AddServiceTelemetry(BillingDiagnostics.Instance);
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
