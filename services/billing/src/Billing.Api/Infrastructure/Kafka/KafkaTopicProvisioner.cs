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
    public async Task EnsureBillingTopicAsync()
    {
        var kafka = options.Value;
        var clientLog = new KafkaClientLog(logger, timeProvider);
        using var admin = new AdminClientBuilder(KafkaClientConfigs.Admin(kafka))
            .SetErrorHandler((_, error) => clientLog.OnError(error))
            .SetLogHandler((_, message) => clientLog.OnLog(message))
            .Build();
        var topic = new TopicSpecification
        {
            Name = EventTopics.Billing,
            NumPartitions = kafka.BillingTopicPartitions,
            ReplicationFactor = kafka.BillingTopicReplicationFactor,
        };
        try
        {
            await admin.CreateTopicsAsync([topic], new CreateTopicsOptions { RequestTimeout = TimeSpan.FromSeconds(10) });
        }
        catch (CreateTopicsException exception)
            when (exception.Results.TrueForAll(result => result.Error.Code is ErrorCode.TopicAlreadyExists or ErrorCode.NoError))
        {
        }
    }
}
