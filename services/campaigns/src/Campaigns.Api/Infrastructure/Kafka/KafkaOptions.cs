namespace Campaigns.Api.Infrastructure.Kafka;

public sealed class KafkaOptions
{
    public const string SectionName = "Kafka";

    public string BootstrapServers { get; set; } = "kafka:9092";

    public string ConsumerGroupId { get; set; } = "campaigns";

    public int CampaignsTopicPartitions { get; set; } = 3;

    public short CampaignsTopicReplicationFactor { get; set; } = 1;

    public int OutboxBatchSize { get; set; } = 100;

    public int OutboxPollMilliseconds { get; set; } = 1000;
}
