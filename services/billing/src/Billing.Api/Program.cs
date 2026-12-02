using Billing.Api;
using Billing.Core;
using Billing.Infrastructure;
using Billing.Infrastructure.Data;
using PetPortal.Hosting.AspNetCore;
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
