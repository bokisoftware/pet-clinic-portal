using Microsoft.EntityFrameworkCore;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;

namespace PetPortal.BuildingBlocks.Infrastructure.Persistence;

public sealed class EfProcessedEventLog(IMessagingDbContext db) : IProcessedEventLog
{
    public Task<bool> ContainsAsync(Guid eventId, CancellationToken cancellationToken) =>
        db.ProcessedEvents.AnyAsync(processed => processed.EventId == eventId, cancellationToken);

    public void Add(ProcessedEvent processedEvent) => db.ProcessedEvents.Add(processedEvent);
}
