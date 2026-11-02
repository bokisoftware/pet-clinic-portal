using Campaigns.Api.Application.Outbox;
using Campaigns.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace Campaigns.Api.Application.Persistence;

public interface ICampaignStore
{
    DbSet<Campaign> Campaigns { get; }

    DbSet<Delivery> Deliveries { get; }

    DbSet<DeliveryEvent> DeliveryEvents { get; }

    DbSet<Unsubscribe> Unsubscribes { get; }

    DbSet<OutboxMessage> OutboxMessages { get; }

    DbSet<ProcessedEvent> ProcessedEvents { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);

    Task<TResult> InTransactionAsync<TResult>(Func<CancellationToken, Task<TResult>> work, CancellationToken cancellationToken);

    Task<bool> TryAcquireSessionLockAsync(string name, CancellationToken cancellationToken);

    Task ReleaseSessionLockAsync(string name);
}
