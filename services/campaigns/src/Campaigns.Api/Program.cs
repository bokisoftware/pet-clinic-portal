using Campaigns.Api.Application;
using Campaigns.Api.Application.Seeding;
using Campaigns.Api.Http;
using Campaigns.Api.Http.OpenApi;
using Campaigns.Api.Infrastructure;
using Campaigns.Api.Infrastructure.Hosting;
using Campaigns.Api.Infrastructure.Telemetry;

if (HealthProbe.IsRequested(args))
{
    return await HealthProbe.RunAsync(HealthProbe.TargetFor(Environment.GetEnvironmentVariable("ASPNETCORE_HTTP_PORTS")));
}

var builder = WebApplication.CreateBuilder(OpenApiExport.HostArguments(DemoSeedCommand.HostArguments(args)));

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
if (OpenApiExport.IsRequested(args))
{
    builder.Services.WithoutServerAndWorkers();
}

var app = builder.Build();
if (DemoSeedCommand.IsRequested(args))
{
    return await DemoSeedCommand.RunAsync(app.Services, Console.In, Console.Out, CancellationToken.None);
}

app.UseCampaignsHttp();
if (OpenApiExport.IsRequested(args))
{
    return await OpenApiExport.RunAsync(app, OpenApiExport.TargetFor(args), CancellationToken.None);
}

await app.RunAsync();
return 0;

public partial class Program;
