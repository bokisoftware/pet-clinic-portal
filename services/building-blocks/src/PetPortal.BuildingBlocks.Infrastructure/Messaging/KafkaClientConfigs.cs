using Confluent.Kafka;

namespace PetPortal.BuildingBlocks.Infrastructure.Messaging;

public static class KafkaClientConfigs
{
    public const string ConsumerClientId = "billing-consumer";
    public const string ProducerClientId = "billing-outbox";
    public const string AdminClientId = "billing-admin";

    private const int ReconnectBackoffMs = 1000;
    private const int ReconnectBackoffMaxMs = 10_000;
    private const int TopicMetadataRefreshIntervalMs = 5000;
    private const int MessageTimeoutMs = 30_000;

    public static ConsumerConfig Consumer(KafkaOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        return new ConsumerConfig
        {
            BootstrapServers = options.BootstrapServers,
            GroupId = options.ConsumerGroupId,
            ClientId = ConsumerClientId,
            AutoOffsetReset = AutoOffsetReset.Earliest,
            EnableAutoCommit = true,
            EnableAutoOffsetStore = false,
            AllowAutoCreateTopics = false,
            TopicMetadataRefreshIntervalMs = TopicMetadataRefreshIntervalMs,
            ReconnectBackoffMs = ReconnectBackoffMs,
            ReconnectBackoffMaxMs = ReconnectBackoffMaxMs,
        };
    }

    public static ProducerConfig Producer(KafkaOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        return new ProducerConfig
        {
            BootstrapServers = options.BootstrapServers,
            ClientId = ProducerClientId,
            Acks = Acks.All,
            EnableIdempotence = true,
            MessageTimeoutMs = MessageTimeoutMs,
            ReconnectBackoffMs = ReconnectBackoffMs,
            ReconnectBackoffMaxMs = ReconnectBackoffMaxMs,
        };
    }

    public static AdminClientConfig Admin(KafkaOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        return new AdminClientConfig
        {
            BootstrapServers = options.BootstrapServers,
            ClientId = AdminClientId,
            ReconnectBackoffMs = ReconnectBackoffMs,
            ReconnectBackoffMaxMs = ReconnectBackoffMaxMs,
        };
    }

    public static IAdminClient CreateAdminClient(KafkaOptions options, ILogger logger, TimeProvider timeProvider)
    {
        var clientLog = new KafkaClientLog(logger, timeProvider);
        return new AdminClientBuilder(Admin(options))
            .SetErrorHandler((_, error) => clientLog.OnError(error))
            .SetLogHandler((_, message) => clientLog.OnLog(message))
            .Build();
    }
}
