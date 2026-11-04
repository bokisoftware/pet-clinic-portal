using Campaigns.Application.Deliveries;
using Campaigns.Domain.Deliveries;
using Microsoft.EntityFrameworkCore;

namespace Campaigns.Infrastructure.Persistence.Repositories;

internal sealed class EfDeliveryEventRepository(CampaignsDbContext db) : IDeliveryEventRepository
{
    public Task<bool> HasOpenedAsync(Guid deliveryId, CancellationToken cancellationToken) =>
        db.DeliveryEvents.AnyAsync(item => item.DeliveryId == deliveryId && item.Kind == DeliveryEventKind.Opened, cancellationToken);

    public void Add(DeliveryEvent deliveryEvent) => db.DeliveryEvents.Add(deliveryEvent);
}
