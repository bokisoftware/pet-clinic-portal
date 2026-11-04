namespace PetPortal.BuildingBlocks.Infrastructure.Messaging;

public sealed class KafkaOptions
{
    public const string SectionName = "Kafka";

    public string BootstrapServers { get; set; } = "kafka:9092";

    public string ConsumerGroupId { get; set; } = string.Empty;

    public int TopicPartitions { get; set; } = 3;

    public short TopicReplicationFactor { get; set; } = 1;

    public int OutboxBatchSize { get; set; } = 100;

    public int OutboxPollMilliseconds { get; set; } = 1000;
}
