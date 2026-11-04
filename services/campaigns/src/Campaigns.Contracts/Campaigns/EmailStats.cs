namespace Campaigns.Contracts.Campaigns;

public sealed record EmailStats(int Sent, int Failed, int Opened, int Clicked, int Unsubscribed);
