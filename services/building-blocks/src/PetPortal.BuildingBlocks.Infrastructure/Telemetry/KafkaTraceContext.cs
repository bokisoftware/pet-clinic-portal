using System.Diagnostics;
using System.Globalization;
using System.Text;
using Confluent.Kafka;

namespace PetPortal.BuildingBlocks.Infrastructure.Telemetry;

public static class KafkaTraceContext
{
    public const string HeaderName = "traceparent";

    public static string? ReadTraceparent(Headers? headers) =>
        headers is not null && headers.TryGetLastBytes(HeaderName, out var bytes) ? Encoding.UTF8.GetString(bytes) : null;

    public static ActivityContext ParentFrom(string? traceparent) =>
        ActivityContext.TryParse(traceparent, null, out var context) ? context : default;

    public static Activity? StartConsume(ActivitySource source, string topic, int partition, long offset, Headers? headers)
    {
        ArgumentNullException.ThrowIfNull(source);
        var activity = source.StartActivity(
            $"{topic} process",
            ActivityKind.Consumer,
            ParentFrom(ReadTraceparent(headers)));
        activity?.SetTag("messaging.system", "kafka");
        activity?.SetTag("messaging.operation.type", "process");
        activity?.SetTag("messaging.destination.name", topic);
        activity?.SetTag("messaging.destination.partition.id", partition.ToString(CultureInfo.InvariantCulture));
        activity?.SetTag("messaging.kafka.offset", offset);
        return activity;
    }

    public static Activity? StartPublish(ActivitySource source, string topic, string messageKey, Guid messageId, string? storedTraceparent)
    {
        ArgumentNullException.ThrowIfNull(source);
        var activity = source.StartActivity(
            $"{topic} publish",
            ActivityKind.Producer,
            ParentFrom(storedTraceparent));
        activity?.SetTag("messaging.system", "kafka");
        activity?.SetTag("messaging.operation.type", "send");
        activity?.SetTag("messaging.destination.name", topic);
        activity?.SetTag("messaging.kafka.message.key", messageKey);
        activity?.SetTag("messaging.message.id", messageId.ToString());
        return activity;
    }
}
