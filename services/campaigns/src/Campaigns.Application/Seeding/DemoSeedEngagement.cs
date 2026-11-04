namespace Campaigns.Application.Seeding;

public sealed record DemoSeedEngagement(double EmailOpened, double EmailClicked, double InAppRead, double InAppClicked, int Unsubscribed)
{
    public static DemoSeedEngagement None { get; } = new(0, 0, 0, 0, 0);

    public static int Share(int count, double share) => (int)Math.Floor(count * Math.Clamp(share, 0, 1));
}
