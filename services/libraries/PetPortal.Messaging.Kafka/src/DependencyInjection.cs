using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using OpenTelemetry.Metrics;
using PetPortal.Messaging.Kafka.Health;
using PetPortal.Messaging.Kafka.Persistence;
using PetPortal.Messaging.Kafka.Telemetry;

namespace PetPortal.Messaging.Kafka;

public static class DependencyInjection
{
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
        services.AddSingleton<OutboxBacklogGauge<TDbContext>>();
        services.ConfigureOpenTelemetryMeterProvider(metrics =>
            metrics.AddInstrumentation(provider => provider.GetRequiredService<OutboxBacklogGauge<TDbContext>>()));
        services.AddSingleton<KafkaHealthCheck>();
        services.AddHealthChecks().AddCheck<KafkaHealthCheck>("kafka", HealthStatus.Degraded);
        return services;
    }
}
