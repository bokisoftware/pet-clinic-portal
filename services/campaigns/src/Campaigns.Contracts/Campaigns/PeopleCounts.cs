namespace Campaigns.Contracts.Campaigns;

public sealed record PeopleCounts(int Recipients, int Delivered, int Opened, int Clicked)
{
    public static PeopleCounts Empty { get; } = new(0, 0, 0, 0);
}
