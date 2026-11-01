using System.Text;
using Billing.Api.Application.Outbox;
using Confluent.Kafka;
using Microsoft.Extensions.Options;

namespace Billing.Api.Infrastructure.Kafka;

public sealed class KafkaOutboxPublisher(
    IOptions<KafkaOptions> options,
    ILogger<KafkaOutboxPublisher> logger,
    TimeProvider timeProvider) : IOutboxPublisher, IDisposable
{
    private const string ContentTypeHeader = "content-type";

    private static readonly TimeSpan FlushTimeout = TimeSpan.FromSeconds(5);

    private static readonly byte[] StructuredContentType =
        Encoding.UTF8.GetBytes("application/cloudevents+json; charset=UTF-8");

    private readonly Lazy<IProducer<string, string>> _producer = new(() =>
    {
        var clientLog = new KafkaClientLog(logger, timeProvider);
        return new ProducerBuilder<string, string>(KafkaClientConfigs.Producer(options.Value))
            .SetErrorHandler((_, error) => clientLog.OnError(error))
            .SetLogHandler((_, message) => clientLog.OnLog(message))
            .Build();
    });

    public async Task PublishAsync(OutboxMessage message, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(message);
        var kafkaMessage = new Message<string, string>
        {
            Key = message.MessageKey,
            Value = message.Payload,
            Headers = [new Header(ContentTypeHeader, StructuredContentType)],
        };
        await _producer.Value.ProduceAsync(message.Topic, kafkaMessage, cancellationToken);
    }

    public void Dispose()
    {
        if (_producer.IsValueCreated)
        {
            _producer.Value.Flush(FlushTimeout);
            _producer.Value.Dispose();
        }
    }
}
