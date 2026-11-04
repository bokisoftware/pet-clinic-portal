namespace Campaigns.Application.Campaigns;

public sealed record CampaignFacts(Guid CampaignId, IReadOnlyList<DeliveryFacts> Deliveries, IReadOnlyList<EventFacts> Reached);
