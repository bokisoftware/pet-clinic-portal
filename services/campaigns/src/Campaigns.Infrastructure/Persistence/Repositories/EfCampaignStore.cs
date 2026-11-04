using Campaigns.Application.Campaigns;
using Campaigns.Application.Deliveries;
using Campaigns.Application.Outbox;
using Campaigns.Application.Persistence;
using Campaigns.Application.Unsubscribes;
using Microsoft.EntityFrameworkCore;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;
using PetPortal.BuildingBlocks.Infrastructure.Persistence;

namespace Campaigns.Infrastructure.Persistence.Repositories;

internal sealed class EfCampaignStore(CampaignsDbContext db) : ICampaignStore
{
    public ICampaignRepository Campaigns { get; } = new EfCampaignRepository(db);

    public IDeliveryRepository Deliveries { get; } = new EfDeliveryRepository(db);

    public IDeliveryEventRepository DeliveryEvents { get; } = new EfDeliveryEventRepository(db);

    public IUnsubscribeRepository Unsubscribes { get; } = new EfUnsubscribeRepository(db);

    public IOutboxRepository Outbox { get; } = new EfOutboxRepository(db);

    public IProcessedEventLog ProcessedEvents { get; } = new EfProcessedEventLog(db);

    public Task SaveChangesAsync(CancellationToken cancellationToken) => db.SaveChangesAsync(cancellationToken);

    public async Task<bool> TryAcquireSessionLockAsync(string name, CancellationToken cancellationToken)
    {
        await db.Database.OpenConnectionAsync(cancellationToken);
        var locked = await db.Database
            .SqlQuery<bool>($"SELECT pg_try_advisory_lock(hashtext({name})) AS \"Value\"")
            .SingleAsync(cancellationToken);
        if (!locked)
        {
            await db.Database.CloseConnectionAsync();
        }

        return locked;
    }

    public async Task ReleaseSessionLockAsync(string name)
    {
        await db.Database.SqlQuery<bool>($"SELECT pg_advisory_unlock(hashtext({name})) AS \"Value\"").SingleAsync();
        await db.Database.CloseConnectionAsync();
    }
}
