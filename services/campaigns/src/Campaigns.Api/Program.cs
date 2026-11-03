using Campaigns.Api.Application;
using Campaigns.Api.Application.Seeding;
using Campaigns.Api.Http;
using Campaigns.Api.Infrastructure;
using Campaigns.Api.Infrastructure.Hosting;
using Campaigns.Api.Infrastructure.Telemetry;

if (HealthProbe.IsRequested(args))
{
    return await HealthProbe.RunAsync(HealthProbe.TargetFor(Environment.GetEnvironmentVariable("ASPNETCORE_HTTP_PORTS")));
}

var builder = WebApplication.CreateBuilder(DemoSeedCommand.HostArguments(args));

builder.Logging.ClearProviders();
builder.Logging.AddJsonConsole(options =>
{
    options.IncludeScopes = true;
    options.UseUtcTimestamp = true;
    options.TimestampFormat = "yyyy-MM-ddTHH:mm:ss.fffZ";
});

builder.AddCampaignsTelemetry();
builder.Services
    .AddCampaignsApplication(builder.Configuration)
    .AddCampaignsInfrastructure(builder.Configuration)
    .AddCampaignsHttp(builder.Configuration);

var app = builder.Build();
if (DemoSeedCommand.IsRequested(args))
{
    return await DemoSeedCommand.RunAsync(app.Services, Console.In, Console.Out, CancellationToken.None);
}

app.UseCampaignsHttp();
await app.RunAsync();
return 0;

public partial class Program;
