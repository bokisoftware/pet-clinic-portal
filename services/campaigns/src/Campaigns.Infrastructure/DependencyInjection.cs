using Campaigns.Application;
using Campaigns.Application.Campaigns;
using Campaigns.Application.Directory;
using Campaigns.Application.Mail;
using Campaigns.Application.Persistence;
using Campaigns.Infrastructure.Directory;
using Campaigns.Infrastructure.Hosting;
using Campaigns.Infrastructure.Mail;
using Campaigns.Infrastructure.Messaging;
using Campaigns.Infrastructure.Persistence;
using Campaigns.Infrastructure.Persistence.Repositories;
using Campaigns.Infrastructure.Telemetry;
using Microsoft.Extensions.Options;
using PetPortal.BuildingBlocks.Infrastructure;
using PetPortal.BuildingBlocks.Infrastructure.Auth;

namespace Campaigns.Infrastructure;

public static class DependencyInjection
{
    public static readonly TimeSpan UpstreamTimeout = TimeSpan.FromSeconds(10);

    public static IServiceCollection AddCampaignsInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        services.AddServiceDatabase<CampaignsDbContext>(configuration, CampaignsDbContext.ConnectionStringName, CampaignsDiagnostics.Instance);
        services.AddScoped<ICampaignStore, EfCampaignStore>();
        services.AddScoped<ICampaignStatsQueries, CampaignStatsQueries>();

        services.AddKafkaMessaging<CampaignsDbContext>(
            configuration,
            CampaignsMessaging.Topology,
            CampaignsDiagnostics.ServiceName);

        services.AddSingleton(provider => new ServiceTokens(
            configuration[JwtSigningKey.SecretSetting] ?? string.Empty,
            provider.GetRequiredService<TimeProvider>()));
        services.AddHttpClient<IPortalDirectory, ApiDirectoryClient>((provider, http) =>
        {
            http.BaseAddress = new Uri(provider.GetRequiredService<IOptions<CampaignsOptions>>().Value.ApiBaseUrl.TrimEnd('/') + "/");
            http.Timeout = UpstreamTimeout;
        });
        services.AddSingleton<IMailSender, MailKitSender>();

        services.AddHostedService<CampaignDispatchWorker>();

        return services;
    }
}
