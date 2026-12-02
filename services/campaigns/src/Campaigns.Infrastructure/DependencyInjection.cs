using Campaigns.Core.Interfaces;
using Campaigns.Core.Models;
using Campaigns.Infrastructure.Data;
using Campaigns.Infrastructure.Data.Repositories;
using Campaigns.Infrastructure.Directory;
using Microsoft.Extensions.Options;
using PetPortal.Hosting;
using PetPortal.Messaging.Kafka;

namespace Campaigns.Infrastructure;

public static class DependencyInjection
{
    public static readonly TimeSpan UpstreamTimeout = TimeSpan.FromSeconds(10);

    public static IServiceCollection AddCampaignsInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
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
