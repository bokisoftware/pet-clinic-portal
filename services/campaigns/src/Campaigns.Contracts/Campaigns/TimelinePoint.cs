namespace Campaigns.Contracts.Campaigns;

public sealed record TimelinePoint(DateTimeOffset At, int Opened, int Clicked, int Read);
