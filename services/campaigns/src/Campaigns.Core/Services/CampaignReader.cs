using Campaigns.Core.Dtos;
using Campaigns.Core.Entities;
using Campaigns.Core.Interfaces;
using Campaigns.Core.Models;
using PetPortal.Primitives;

namespace Campaigns.Core.Services;

public sealed class CampaignReader(ICampaignStore store, ICampaignStatsQueries stats, CampaignAccess access)
{
    public async Task<Campaign> ManagedAsync(Caller caller, Guid id, CancellationToken cancellationToken)
    {
        var campaign = await store.Campaigns.FindAsync(id, cancellationToken)
            ?? throw new ResourceNotFoundException($"Campaign {id} was not found.");
        await access.EnsureCanManageAsync(caller, campaign, cancellationToken);
        return campaign;
    }

    public async Task<CampaignView> ViewAsync(Campaign campaign, CancellationToken cancellationToken) =>
        (await ViewsAsync([campaign], cancellationToken))[0];

    public async Task<IReadOnlyList<CampaignView>> ViewsAsync(IReadOnlyList<Campaign> campaigns, CancellationToken cancellationToken)
    {
        if (campaigns.Count == 0)
        {
            return [];
        }

        var facts = (await stats.SummaryFactsAsync([.. campaigns.Select(campaign => campaign.Id)], cancellationToken))
            .ToDictionary(item => item.CampaignId);
        return campaigns.Select(campaign => new CampaignView(campaign, SummaryOf(facts.GetValueOrDefault(campaign.Id)))).ToList();
    }

    private static CampaignSummary SummaryOf(CampaignFacts? facts)
    {
        IReadOnlyList<DeliveryFacts> deliveries = facts?.Deliveries ?? [];
        IReadOnlyList<EventFacts> events = facts?.Reached ?? [];
        var people = PeopleCounting.Of(deliveries, events);
        return new CampaignSummary(
            people.Recipients,
            deliveries.Count(delivery => delivery.Status == DeliveryStatus.Sent),
            events.Count(item => item.Kind == DeliveryEventKind.Opened),
            events.Count(item => item.Kind == DeliveryEventKind.Clicked),
            people);
    }
}
