using Campaigns.Core.Dtos;
using Campaigns.Core.Entities;

namespace Campaigns.Core.Models;

public sealed record CampaignView(Campaign Campaign, CampaignSummary Summary);
