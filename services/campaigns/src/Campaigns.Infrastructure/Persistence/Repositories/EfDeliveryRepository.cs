using Campaigns.Application.Deliveries;
using Campaigns.Domain.Deliveries;
using Microsoft.EntityFrameworkCore;

namespace Campaigns.Infrastructure.Persistence.Repositories;

internal sealed class EfDeliveryRepository(CampaignsDbContext db) : IDeliveryRepository
{
    public async Task<IReadOnlyList<Delivery>> ListForCampaignAsync(Guid campaignId, CancellationToken cancellationToken) =>
        await db.Deliveries
            .Where(delivery => delivery.CampaignId == campaignId && !delivery.IsTest)
            .ToListAsync(cancellationToken);

    public Task<Delivery?> FindByTokenAsync(string token, CancellationToken cancellationToken) =>
        db.Deliveries.AsNoTracking().FirstOrDefaultAsync(delivery => delivery.Token == token, cancellationToken);

    public Task<Delivery?> FindForUserAsync(Guid deliveryId, Guid userId, CancellationToken cancellationToken) =>
        db.Deliveries.AsNoTracking().FirstOrDefaultAsync(delivery => delivery.Id == deliveryId && delivery.UserId == userId, cancellationToken);

    public Task<Delivery?> FindInAppForUserAsync(Guid deliveryId, Guid userId, CancellationToken cancellationToken) =>
        db.Deliveries.AsNoTracking().FirstOrDefaultAsync(
            delivery => delivery.Id == deliveryId && delivery.UserId == userId && delivery.Channel == DeliveryChannel.InApp,
            cancellationToken);

    public void Add(Delivery delivery) => db.Deliveries.Add(delivery);

    public void AddRange(IEnumerable<Delivery> deliveries) => db.Deliveries.AddRange(deliveries);
}
