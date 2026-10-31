namespace Billing.Api.Application.Persistence;

public interface IProcessedEventLog
{
    Task<bool> ContainsAsync(Guid eventId, CancellationToken cancellationToken);

    void Add(ProcessedEvent processedEvent);
}
