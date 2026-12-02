using Campaigns.Core.Models;

namespace Campaigns.Core.Interfaces;

public interface ICampaignStatsQueries
{
    Task<IReadOnlyList<DeliveryFacts>> DeliveriesAsync(Guid campaignId, CancellationToken cancellationToken);

    Task<IReadOnlyList<EventFacts>> EventsAsync(Guid campaignId, CancellationToken cancellationToken);

    Task<IReadOnlyList<CampaignFacts>> SummaryFactsAsync(IReadOnlyCollection<Guid> campaignIds, CancellationToken cancellationToken);
}
