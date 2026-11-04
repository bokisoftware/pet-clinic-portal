using Campaigns.Domain.Campaigns;
using Campaigns.Domain.Deliveries;

namespace Campaigns.Domain;

public static class DomainNames
{
    private static readonly Dictionary<CampaignStatus, string> StatusNames = new()
    {
        [CampaignStatus.Draft] = "draft",
        [CampaignStatus.Scheduled] = "scheduled",
        [CampaignStatus.Sending] = "sending",
        [CampaignStatus.Sent] = "sent",
        [CampaignStatus.Cancelled] = "cancelled",
    };

    private static readonly Dictionary<DeliveryChannel, string> ChannelNames = new()
    {
        [DeliveryChannel.InApp] = "in_app",
        [DeliveryChannel.Email] = "email",
    };

    private static readonly Dictionary<DeliveryStatus, string> DeliveryStatusNames = new()
    {
        [DeliveryStatus.Pending] = "pending",
        [DeliveryStatus.Sent] = "sent",
        [DeliveryStatus.Failed] = "failed",
    };

    private static readonly Dictionary<DeliveryEventKind, string> EventKindNames = new()
    {
        [DeliveryEventKind.Delivered] = "delivered",
        [DeliveryEventKind.Opened] = "opened",
        [DeliveryEventKind.Clicked] = "clicked",
        [DeliveryEventKind.Unsubscribed] = "unsubscribed",
    };

    public static string ToName(this CampaignStatus value) => StatusNames[value];

    public static string ToName(this DeliveryChannel value) => ChannelNames[value];

    public static string ToName(this DeliveryStatus value) => DeliveryStatusNames[value];

    public static string ToName(this DeliveryEventKind value) => EventKindNames[value];

    public static CampaignStatus ParseCampaignStatus(string name) => Parse(StatusNames, name);

    public static bool TryParseCampaignStatus(string? name, out CampaignStatus status)
    {
        var match = StatusNames.FirstOrDefault(pair => string.Equals(pair.Value, name, StringComparison.Ordinal));
        status = match.Key;
        return match.Value is not null;
    }

    public static DeliveryChannel ParseChannel(string name) => Parse(ChannelNames, name);

    public static DeliveryStatus ParseDeliveryStatus(string name) => Parse(DeliveryStatusNames, name);

    public static DeliveryEventKind ParseEventKind(string name) => Parse(EventKindNames, name);

    private static TEnum Parse<TEnum>(Dictionary<TEnum, string> names, string name)
        where TEnum : struct, Enum
    {
        foreach (var (value, text) in names)
        {
            if (string.Equals(text, name, StringComparison.Ordinal))
            {
                return value;
            }
        }

        throw new ArgumentOutOfRangeException(nameof(name), name, $"Unknown {typeof(TEnum).Name} name.");
    }
}
