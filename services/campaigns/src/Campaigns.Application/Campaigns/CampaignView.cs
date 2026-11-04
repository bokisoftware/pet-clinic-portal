using Campaigns.Contracts.Campaigns;
using Campaigns.Domain.Campaigns;

namespace Campaigns.Application.Campaigns;

public sealed record CampaignView(Campaign Campaign, CampaignSummary Summary);
