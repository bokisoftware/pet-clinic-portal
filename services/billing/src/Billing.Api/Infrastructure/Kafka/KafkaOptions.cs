namespace Billing.Api.Infrastructure.Kafka;

public sealed class KafkaOptions
{
    public const string SectionName = "Kafka";

    public string BootstrapServers { get; set; } = "kafka:9092";

    public string ConsumerGroupId { get; set; } = "billing";

    public int BillingTopicPartitions { get; set; } = 3;

    public short BillingTopicReplicationFactor { get; set; } = 1;

    public int OutboxBatchSize { get; set; } = 100;

    public int OutboxPollMilliseconds { get; set; } = 1000;
}
