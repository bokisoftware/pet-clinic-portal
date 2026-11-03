namespace Campaigns.Api.Application.Campaigns;

public sealed record CampaignSummary(int Recipients, int Delivered, int Opened, int Clicked, PeopleCounts People)
{
    public static CampaignSummary Empty { get; } = new(0, 0, 0, 0, PeopleCounts.Empty);
}
