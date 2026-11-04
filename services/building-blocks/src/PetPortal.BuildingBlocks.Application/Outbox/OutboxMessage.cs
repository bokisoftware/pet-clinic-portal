namespace PetPortal.BuildingBlocks.Application.Outbox;

public sealed class OutboxMessage
{
    public const int MaxErrorLength = 2000;
    public const int MaxTraceparentLength = 64;
    public const int DeadAfterAttempts = 6;

    private OutboxMessage()
    {
        Topic = string.Empty;
        MessageKey = string.Empty;
        EventType = string.Empty;
        Payload = string.Empty;
    }

    public OutboxMessage(
        Guid id,
        string topic,
        string messageKey,
        string eventType,
        string payload,
        DateTimeOffset occurredAt,
        string? traceparent = null)
    {
        Id = id;
        Topic = topic;
        MessageKey = messageKey;
        EventType = eventType;
        Payload = payload;
        OccurredAt = occurredAt;
        Traceparent = traceparent is { Length: <= MaxTraceparentLength } ? traceparent : null;
    }

    public Guid Id { get; private set; }

    public long Sequence { get; private set; }

    public string Topic { get; private set; }

    public string MessageKey { get; private set; }

    public string EventType { get; private set; }

    public string Payload { get; private set; }

    public DateTimeOffset OccurredAt { get; private set; }

    public DateTimeOffset? PublishedAt { get; private set; }

    public string? Traceparent { get; private set; }

    public int Attempts { get; private set; }

    public string? LastError { get; private set; }

    public DateTimeOffset? DeadAt { get; private set; }

    public bool IsDead => DeadAt is not null;

    public void MarkPublished(DateTimeOffset publishedAt)
    {
        PublishedAt = publishedAt;
        Attempts++;
        LastError = null;
    }

    public void RecordFailure(string error, DateTimeOffset failedAt, bool transient = false)
    {
        ArgumentNullException.ThrowIfNull(error);
        Attempts++;
        LastError = error.Length > MaxErrorLength ? error[..MaxErrorLength] : error;
        if (!transient && Attempts >= DeadAfterAttempts)
        {
            DeadAt = failedAt;
        }
    }
}
