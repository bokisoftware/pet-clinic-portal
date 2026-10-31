using Confluent.Kafka;

namespace Billing.Api.Infrastructure.Kafka;

public static class KafkaClientConfigs
{
    public static ConsumerConfig Consumer(KafkaOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        return new ConsumerConfig
        {
            BootstrapServers = options.BootstrapServers,
            GroupId = options.ConsumerGroupId,
            ClientId = "billing-consumer",
            AutoOffsetReset = AutoOffsetReset.Earliest,
            EnableAutoCommit = true,
            EnableAutoOffsetStore = false,
            AllowAutoCreateTopics = false,
            TopicMetadataRefreshIntervalMs = 5000,
            ReconnectBackoffMs = 1000,
            ReconnectBackoffMaxMs = 10000,
        };
    }

    public static ProducerConfig Producer(KafkaOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        return new ProducerConfig
        {
            BootstrapServers = options.BootstrapServers,
            ClientId = "billing-outbox",
            Acks = Acks.All,
            EnableIdempotence = true,
            MessageTimeoutMs = 30000,
            ReconnectBackoffMs = 1000,
            ReconnectBackoffMaxMs = 10000,
        };
    }

    public static AdminClientConfig Admin(KafkaOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        return new AdminClientConfig
        {
            BootstrapServers = options.BootstrapServers,
            ClientId = "billing-admin",
            ReconnectBackoffMs = 1000,
            ReconnectBackoffMaxMs = 10000,
        };
    }
}
