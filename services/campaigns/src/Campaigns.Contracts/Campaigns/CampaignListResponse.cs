namespace Campaigns.Contracts.Campaigns;

public sealed record CampaignListResponse(IReadOnlyList<CampaignResponse> Items);
