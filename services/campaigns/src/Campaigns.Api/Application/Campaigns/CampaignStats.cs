namespace Campaigns.Api.Application.Campaigns;

public sealed record CampaignStats(
    int Recipients,
    PeopleCounts People,
    EmailStats Email,
    InAppStats InApp,
    StatsRates Rates,
    IReadOnlyList<LinkStats> Links,
    IReadOnlyList<TimelinePoint> Timeline);

public sealed record EmailStats(int Sent, int Failed, int Opened, int Clicked, int Unsubscribed);

public sealed record InAppStats(int Sent, int Read, int Clicked);

public sealed record StatsRates(double EmailOpen, double EmailClick, double InAppRead, double InAppClick);

public sealed record LinkStats(string Url, int Clicks, int UniqueClickers);

public sealed record TimelinePoint(DateTimeOffset At, int Opened, int Clicked, int Read);
