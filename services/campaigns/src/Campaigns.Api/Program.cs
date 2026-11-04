using Campaigns.Api;
using Campaigns.Application;
using Campaigns.Application.Seeding;
using Campaigns.Infrastructure;
using Campaigns.Infrastructure.Persistence;
using Campaigns.Infrastructure.Telemetry;
using PetPortal.BuildingBlocks.Api.Health;
using PetPortal.BuildingBlocks.Api.OpenApi;
using PetPortal.BuildingBlocks.Api.Telemetry;

if (HealthProbe.IsRequested(args))
{
    return await HealthProbe.RunAsync(HealthProbe.TargetFor(Environment.GetEnvironmentVariable("ASPNETCORE_HTTP_PORTS")));
}

var builder = WebApplication.CreateBuilder(DemoSeedCommand.HostArguments(args)).WithPlaceholderSettings(CampaignsDbContext.ConnectionStringName);

builder.Logging.ClearProviders();
builder.Logging.AddJsonConsole(options =>
{
    options.IncludeScopes = true;
    options.UseUtcTimestamp = true;
    options.TimestampFormat = "yyyy-MM-ddTHH:mm:ss.fffZ";
});

builder.AddServiceTelemetry<CampaignsDbContext>(CampaignsDiagnostics.Instance);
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
