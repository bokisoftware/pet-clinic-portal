using Campaigns.Api.Application;
using Campaigns.Api.Application.Directory;
using Campaigns.Api.Application.Mail;
using Campaigns.Api.Application.Persistence;
using Campaigns.Api.Http.Auth;
using Campaigns.Api.Infrastructure.Directory;
using Campaigns.Api.Infrastructure.Health;
using Campaigns.Api.Infrastructure.Hosting;
using Campaigns.Api.Infrastructure.Kafka;
using Campaigns.Api.Infrastructure.Mail;
using Campaigns.Api.Infrastructure.Persistence;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Options;

namespace Campaigns.Api.Infrastructure;

public static class CampaignsInfrastructure
{
    public static readonly TimeSpan UpstreamTimeout = TimeSpan.FromSeconds(10);

    public static IServiceCollection AddCampaignsInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        var connectionString = configuration.GetConnectionString(CampaignsDatabase.ConnectionStringName);
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                $"Set ConnectionStrings__{CampaignsDatabase.ConnectionStringName} to the campaigns database connection string.");
        }

        services.AddDbContext<CampaignsDbContext>(options => CampaignsDatabase.Configure(options, connectionString));
        services.AddScoped<ICampaignStore>(provider => provider.GetRequiredService<CampaignsDbContext>());

        services.AddOptions<KafkaOptions>()
            .Bind(configuration.GetSection(KafkaOptions.SectionName))
            .Validate(options => !string.IsNullOrWhiteSpace(options.BootstrapServers), "Kafka:BootstrapServers must be set.")
            .Validate(options => !string.IsNullOrWhiteSpace(options.ConsumerGroupId), "Kafka:ConsumerGroupId must be set.")
            .Validate(options => options.CampaignsTopicPartitions > 0, "Kafka:CampaignsTopicPartitions must be positive.")
            .Validate(options => options.CampaignsTopicReplicationFactor > 0, "Kafka:CampaignsTopicReplicationFactor must be positive.")
            .Validate(options => options.OutboxBatchSize > 0, "Kafka:OutboxBatchSize must be positive.")
            .Validate(options => options.OutboxPollMilliseconds > 0, "Kafka:OutboxPollMilliseconds must be positive.")
            .ValidateOnStart();
        services.AddSingleton<KafkaTopicProvisioner>();
        services.AddSingleton<IOutboxPublisher, KafkaOutboxPublisher>();

        services.AddSingleton(provider => new ServiceTokens(
            configuration[CampaignsAuthentication.JwtSecretKey] ?? string.Empty,
            provider.GetRequiredService<TimeProvider>()));
        services.AddHttpClient<IPortalDirectory, ApiDirectoryClient>((provider, http) =>
        {
            http.BaseAddress = new Uri(provider.GetRequiredService<IOptions<CampaignsOptions>>().Value.ApiBaseUrl.TrimEnd('/') + "/");
            http.Timeout = UpstreamTimeout;
        });
        services.AddHttpClient<IMailbox, MailpitMailbox>((provider, http) =>
        {
            http.BaseAddress = new Uri(provider.GetRequiredService<IOptions<MailOptions>>().Value.MailpitUrl.TrimEnd('/') + "/");
            http.Timeout = UpstreamTimeout;
        });
        services.AddSingleton<IMailSender, MailKitSender>();

        services.AddHostedService<DatabaseMigrator>();
        services.AddHostedService<KafkaConsumerWorker>();
        services.AddHostedService<OutboxRelayWorker>();
        services.AddHostedService<CampaignDispatchWorker>();

        services.AddSingleton<KafkaHealthCheck>();
        services.AddHealthChecks()
            .AddCheck<DatabaseHealthCheck>("database", HealthStatus.Unhealthy)
            .AddCheck<KafkaHealthCheck>("kafka", HealthStatus.Degraded);
        return services;
    }
}
