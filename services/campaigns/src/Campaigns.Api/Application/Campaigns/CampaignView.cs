using Campaigns.Api.Domain;

namespace Campaigns.Api.Application.Campaigns;

public sealed record CampaignView(Campaign Campaign, CampaignSummary Summary);
