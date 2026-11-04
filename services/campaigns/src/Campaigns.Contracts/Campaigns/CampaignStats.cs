namespace Campaigns.Contracts.Campaigns;

public sealed record CampaignStats(
    int Recipients,
    PeopleCounts People,
    EmailStats Email,
    InAppStats InApp,
    StatsRates Rates,
    IReadOnlyList<LinkStats> Links,
    IReadOnlyList<TimelinePoint> Timeline);
