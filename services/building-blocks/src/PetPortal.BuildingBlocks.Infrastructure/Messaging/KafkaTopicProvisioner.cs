using Confluent.Kafka;
using Confluent.Kafka.Admin;
using Microsoft.Extensions.Options;

namespace PetPortal.BuildingBlocks.Infrastructure.Messaging;

public sealed class KafkaTopicProvisioner(
    IOptions<KafkaOptions> options,
    MessagingTopology topology,
    ILogger<KafkaTopicProvisioner> logger,
    TimeProvider timeProvider)
{
    private static readonly TimeSpan CreateTopicTimeout = TimeSpan.FromSeconds(10);

    public async Task EnsurePublishedTopicAsync()
    {
        var kafka = options.Value;
        using var admin = KafkaClientConfigs.CreateAdminClient(kafka, logger, timeProvider);
        var topic = new TopicSpecification
        {
            Name = topology.PublishedTopic,
            NumPartitions = kafka.TopicPartitions,
            ReplicationFactor = kafka.TopicReplicationFactor,
        };
        try
        {
            await admin.CreateTopicsAsync([topic], new CreateTopicsOptions { RequestTimeout = CreateTopicTimeout });
        }
        catch (CreateTopicsException exception)
            when (exception.Results.TrueForAll(result => result.Error.Code is ErrorCode.TopicAlreadyExists or ErrorCode.NoError))
        {
        }
    }
}
