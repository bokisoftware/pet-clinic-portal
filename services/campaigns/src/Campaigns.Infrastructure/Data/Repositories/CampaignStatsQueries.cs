using Campaigns.Core.Entities;
using Campaigns.Core.Interfaces;
using Campaigns.Core.Models;
using Microsoft.EntityFrameworkCore;

namespace Campaigns.Infrastructure.Data.Repositories;

internal sealed class CampaignStatsQueries(CampaignsDbContext db) : ICampaignStatsQueries
{
    public async Task<IReadOnlyList<DeliveryFacts>> DeliveriesAsync(Guid campaignId, CancellationToken cancellationToken) =>
        await db.Deliveries.AsNoTracking()
            .Where(delivery => delivery.CampaignId == campaignId && !delivery.IsTest)
            .Select(delivery => new DeliveryFacts(delivery.Id, delivery.UserId, delivery.Channel, delivery.Status))
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<EventFacts>> EventsAsync(Guid campaignId, CancellationToken cancellationToken) =>
        await (
                from item in db.DeliveryEvents.AsNoTracking()
                join delivery in db.Deliveries on item.DeliveryId equals delivery.Id
                where delivery.CampaignId == campaignId && !delivery.IsTest
                select new EventFacts(item.DeliveryId, item.Kind, item.Link, item.At))
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<CampaignFacts>> SummaryFactsAsync(IReadOnlyCollection<Guid> campaignIds, CancellationToken cancellationToken)
    {
        var deliveries = await db.Deliveries.AsNoTracking()
            .Where(delivery => campaignIds.Contains(delivery.CampaignId) && !delivery.IsTest)
            .Select(delivery => new { delivery.CampaignId, delivery.Id, delivery.UserId, delivery.Channel, delivery.Status })
            .ToListAsync(cancellationToken);
        var reached = await (
                from item in db.DeliveryEvents.AsNoTracking()
                join delivery in db.Deliveries on item.DeliveryId equals delivery.Id
                where campaignIds.Contains(delivery.CampaignId)
                    && !delivery.IsTest
                    && (item.Kind == DeliveryEventKind.Opened || item.Kind == DeliveryEventKind.Clicked)
                select new { delivery.CampaignId, item.DeliveryId, item.Kind })
            .Distinct()
            .ToListAsync(cancellationToken);
        return campaignIds
            .Select(id => new CampaignFacts(
                id,
                deliveries
                    .Where(delivery => delivery.CampaignId == id)
                    .Select(delivery => new DeliveryFacts(delivery.Id, delivery.UserId, delivery.Channel, delivery.Status))
                    .ToList(),
                reached
                    .Where(item => item.CampaignId == id)
                    .Select(item => new EventFacts(item.DeliveryId, item.Kind, null, DateTimeOffset.MinValue))
                    .ToList()))
            .ToList();
    }
}
