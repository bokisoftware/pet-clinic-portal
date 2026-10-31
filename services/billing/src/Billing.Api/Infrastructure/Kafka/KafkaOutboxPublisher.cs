using System.Text;
using Billing.Api.Application.Outbox;
using Confluent.Kafka;
using Microsoft.Extensions.Options;

namespace Billing.Api.Infrastructure.Kafka;

public sealed class KafkaOutboxPublisher(IOptions<KafkaOptions> options) : IOutboxPublisher, IDisposable
{
    private static readonly byte[] StructuredContentType =
        Encoding.UTF8.GetBytes("application/cloudevents+json; charset=UTF-8");

    private readonly Lazy<IProducer<string, string>> _producer = new(
        () => new ProducerBuilder<string, string>(KafkaClientConfigs.Producer(options.Value)).Build());

    public async Task PublishAsync(OutboxMessage message, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(message);
        var kafkaMessage = new Message<string, string>
        {
            Key = message.MessageKey,
            Value = message.Payload,
            Headers = [new Header("content-type", StructuredContentType)],
        };
        await _producer.Value.ProduceAsync(message.Topic, kafkaMessage, cancellationToken);
    }

    public void Dispose()
    {
        if (_producer.IsValueCreated)
        {
            _producer.Value.Flush(TimeSpan.FromSeconds(5));
            _producer.Value.Dispose();
        }
    }
}
