using Campaigns.Api;
using Campaigns.Core;
using Campaigns.Core.Services;
using Campaigns.Infrastructure;
using Campaigns.Infrastructure.Data;
using PetPortal.Hosting.AspNetCore;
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
