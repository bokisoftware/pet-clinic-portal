using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using PetPortal.BuildingBlocks.Infrastructure.Health;
using PetPortal.BuildingBlocks.Infrastructure.Hosting;
using PetPortal.BuildingBlocks.Infrastructure.Messaging;
using PetPortal.BuildingBlocks.Infrastructure.Persistence;
using PetPortal.BuildingBlocks.Infrastructure.Telemetry;

namespace PetPortal.BuildingBlocks.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddServiceDatabase<TDbContext>(
        this IServiceCollection services,
        IConfiguration configuration,
        string connectionStringName,
        ServiceDiagnostics diagnostics)
        where TDbContext : DbContext, IMessagingDbContext
    {
        ArgumentNullException.ThrowIfNull(configuration);
        ArgumentNullException.ThrowIfNull(diagnostics);
        var connectionString = configuration.GetConnectionString(connectionStringName);
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                $"Set ConnectionStrings__{connectionStringName} to the {diagnostics.ServiceName} database connection string.");
        }

        services.TryAddSingleton(diagnostics);
        services.AddDbContext<TDbContext>(options => PostgresDatabase.Configure(options, connectionString));
        services.AddHostedService<DatabaseMigrator<TDbContext>>();
        services.AddHealthChecks().AddCheck<DatabaseHealthCheck<TDbContext>>("database", HealthStatus.Unhealthy);
        return services;
    }

    public static IServiceCollection AddKafkaMessaging<TDbContext>(
        this IServiceCollection services,
        IConfiguration configuration,
        MessagingTopology topology,
        string defaultConsumerGroupId)
        where TDbContext : DbContext, IMessagingDbContext
    {
        ArgumentNullException.ThrowIfNull(configuration);
        services.AddOptions<KafkaOptions>()
            .Configure(options => options.ConsumerGroupId = defaultConsumerGroupId)
            .Bind(configuration.GetSection(KafkaOptions.SectionName))
            .Validate(options => !string.IsNullOrWhiteSpace(options.BootstrapServers), "Kafka:BootstrapServers must be set.")
            .Validate(options => !string.IsNullOrWhiteSpace(options.ConsumerGroupId), "Kafka:ConsumerGroupId must be set.")
            .Validate(options => options.TopicPartitions > 0, "Kafka:TopicPartitions must be positive.")
            .Validate(options => options.TopicReplicationFactor > 0, "Kafka:TopicReplicationFactor must be positive.")
            .Validate(options => options.OutboxBatchSize > 0, "Kafka:OutboxBatchSize must be positive.")
            .Validate(options => options.OutboxPollMilliseconds > 0, "Kafka:OutboxPollMilliseconds must be positive.")
            .ValidateOnStart();
        services.AddSingleton(topology);
        services.AddSingleton<KafkaTopicProvisioner>();
        services.AddSingleton<IOutboxPublisher, KafkaOutboxPublisher>();
        services.AddHostedService<KafkaConsumerWorker>();
        services.AddHostedService<OutboxRelayWorker<TDbContext>>();
        services.AddSingleton<KafkaHealthCheck>();
        services.AddHealthChecks().AddCheck<KafkaHealthCheck>("kafka", HealthStatus.Degraded);
        return services;
    }
}
