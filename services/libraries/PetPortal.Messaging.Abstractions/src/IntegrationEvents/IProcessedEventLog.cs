namespace PetPortal.Messaging.Abstractions.IntegrationEvents;

public interface IProcessedEventLog
{
    Task<bool> ContainsAsync(Guid eventId, CancellationToken cancellationToken);

    void Add(ProcessedEvent processedEvent);
}
