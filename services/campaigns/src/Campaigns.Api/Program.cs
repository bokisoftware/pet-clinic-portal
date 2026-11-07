using Campaigns.Api;
using Campaigns.Application;
using Campaigns.Application.Seeding;
using Campaigns.Infrastructure;
using Campaigns.Infrastructure.Persistence;
using Campaigns.Infrastructure.Telemetry;
using PetPortal.Hosting.AspNetCore.Health;
using PetPortal.Hosting.AspNetCore.Hosting;
using PetPortal.Hosting.AspNetCore.OpenApi;
using PetPortal.Hosting.AspNetCore.Telemetry;

if (HealthProbe.IsRequested(args))
{
    return await ServiceHost.ProbeAsync();
}

var builder = ServiceHost.CreateBuilder(DemoSeedCommand.HostArguments(args), CampaignsDbContext.ConnectionStringName);

builder.AddServiceTelemetry(CampaignsDiagnostics.Instance);
builder.Services
    .AddCampaignsApplication(builder.Configuration)
    .AddCampaignsInfrastructure(builder.Configuration)
    .AddCampaignsApi(builder.Configuration);

builder.WithoutHostedServicesWhileGenerating();

var app = builder.Build();
if (DemoSeedCommand.IsRequested(args))
{
    return await DemoSeedCommand.RunAsync(app.Services, Console.In, Console.Out, CancellationToken.None);
}

app.UseCampaignsApi();
await app.RunAsync();
return 0;

public partial class Program;
