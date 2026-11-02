using Campaigns.Api.Application.Events;
using Confluent.Kafka;
using Confluent.Kafka.Admin;
using Microsoft.Extensions.Options;

namespace Campaigns.Api.Infrastructure.Kafka;

public sealed class KafkaTopicProvisioner(
    IOptions<KafkaOptions> options,
    ILogger<KafkaTopicProvisioner> logger,
    TimeProvider timeProvider)
{
    private static readonly TimeSpan CreateTopicTimeout = TimeSpan.FromSeconds(10);

    public async Task EnsureCampaignsTopicAsync()
    {
        var kafka = options.Value;
        using var admin = KafkaClientConfigs.CreateAdminClient(kafka, logger, timeProvider);
        var topic = new TopicSpecification
        {
            Name = EventTopics.Campaigns,
            NumPartitions = kafka.CampaignsTopicPartitions,
            ReplicationFactor = kafka.CampaignsTopicReplicationFactor,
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
