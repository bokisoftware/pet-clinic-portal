using Billing.Api.Application.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Billing.Api.Infrastructure.Persistence;

internal sealed class EfProcessedEventLog(BillingDbContext db) : IProcessedEventLog
{
    public Task<bool> ContainsAsync(Guid eventId, CancellationToken cancellationToken) =>
        db.ProcessedEvents.AnyAsync(processed => processed.EventId == eventId, cancellationToken);

    public void Add(ProcessedEvent processedEvent) => db.ProcessedEvents.Add(processedEvent);
}
