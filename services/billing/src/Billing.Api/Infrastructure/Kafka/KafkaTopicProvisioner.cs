using Billing.Api.Application.Events;
using Confluent.Kafka;
using Confluent.Kafka.Admin;
using Microsoft.Extensions.Options;

namespace Billing.Api.Infrastructure.Kafka;

public sealed class KafkaTopicProvisioner(
    IOptions<KafkaOptions> options,
    ILogger<KafkaTopicProvisioner> logger,
    TimeProvider timeProvider)
{
    private static readonly TimeSpan CreateTopicTimeout = TimeSpan.FromSeconds(10);

    public async Task EnsureBillingTopicAsync()
    {
        var kafka = options.Value;
        using var admin = KafkaClientConfigs.CreateAdminClient(kafka, logger, timeProvider);
        var topic = new TopicSpecification
        {
            Name = EventTopics.Billing,
            NumPartitions = kafka.BillingTopicPartitions,
            ReplicationFactor = kafka.BillingTopicReplicationFactor,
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
