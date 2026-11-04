using System.Diagnostics;
using System.Text;
using Confluent.Kafka;
using Microsoft.Extensions.Options;
using PetPortal.BuildingBlocks.Application.Outbox;
using PetPortal.BuildingBlocks.Infrastructure.Telemetry;

namespace PetPortal.BuildingBlocks.Infrastructure.Messaging;

public sealed class KafkaOutboxPublisher(
    IOptions<KafkaOptions> options,
    ServiceDiagnostics diagnostics,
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
        using var activity = KafkaTraceContext.StartPublish(diagnostics.ActivitySource, message.Topic, message.MessageKey, message.Id, message.Traceparent);
        try
        {
            await _producer.Value.ProduceAsync(message.Topic, ToKafkaMessage(message, activity?.Id ?? message.Traceparent), cancellationToken);
        }
        catch (Exception exception)
        {
            activity?.AddException(exception);
            activity?.SetStatus(ActivityStatusCode.Error, exception.Message);
            throw;
        }
    }

    public static Message<string, string> ToKafkaMessage(OutboxMessage message, string? traceparent)
    {
        ArgumentNullException.ThrowIfNull(message);
        var headers = new Headers { new Header(ContentTypeHeader, StructuredContentType) };
        if (!string.IsNullOrEmpty(traceparent))
        {
            headers.Add(KafkaTraceContext.HeaderName, Encoding.UTF8.GetBytes(traceparent));
        }

        return new Message<string, string>
        {
            Key = message.MessageKey,
            Value = message.Payload,
            Headers = headers,
        };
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
