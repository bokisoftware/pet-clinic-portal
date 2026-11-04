using Confluent.Kafka;

namespace PetPortal.BuildingBlocks.Infrastructure.Messaging;

public sealed partial class KafkaClientLog(ILogger logger, TimeProvider timeProvider)
{
    public static readonly TimeSpan RepeatInterval = TimeSpan.FromMinutes(1);

    private readonly Lock _gate = new();
    private ErrorCode? _lastCode;
    private DateTimeOffset _lastLoggedAt;

    public void OnLog(LogMessage message)
    {
        ArgumentNullException.ThrowIfNull(message);
        LogClientMessage(message.Name, message.Facility, message.Message);
    }

    public void OnError(Error error)
    {
        ArgumentNullException.ThrowIfNull(error);
        if (ShouldLog(error.Code))
        {
            LogClientError(error.Code, error.Reason);
        }
    }

    public bool ShouldLog(ErrorCode code)
    {
        var now = timeProvider.GetUtcNow();
        lock (_gate)
        {
            if (_lastCode == code && now - _lastLoggedAt < RepeatInterval)
            {
                return false;
            }

            _lastCode = code;
            _lastLoggedAt = now;
            return true;
        }
    }

    [LoggerMessage(EventId = 5001, Level = LogLevel.Debug, Message = "librdkafka {Client} {Facility}: {Text}")]
    private partial void LogClientMessage(string client, string facility, string text);

    [LoggerMessage(EventId = 5002, Level = LogLevel.Warning, Message = "Kafka client error {Code}: {Reason}")]
    private partial void LogClientError(ErrorCode code, string reason);
}
