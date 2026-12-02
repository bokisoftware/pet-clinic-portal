using Campaigns.Core.Entities;
using Campaigns.Core.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Campaigns.Infrastructure.Data.Repositories;

internal sealed class EfDeliveryEventRepository(CampaignsDbContext db) : IDeliveryEventRepository
{
    public Task<bool> HasOpenedAsync(Guid deliveryId, CancellationToken cancellationToken) =>
        db.DeliveryEvents.AnyAsync(item => item.DeliveryId == deliveryId && item.Kind == DeliveryEventKind.Opened, cancellationToken);

    public void Add(DeliveryEvent deliveryEvent) => db.DeliveryEvents.Add(deliveryEvent);
}
