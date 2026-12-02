namespace Campaigns.Core.Entities;

public sealed class DeliveryEvent
{
    public const int MaxUserAgentLength = 200;
    public const int MaxLinkLength = CampaignContent.MaxCtaUrlLength;

    private DeliveryEvent()
    {
    }

    public long Id { get; private set; }

    public Guid DeliveryId { get; private set; }

    public DeliveryEventKind Kind { get; private set; }

    public string? Link { get; private set; }

    public DateTimeOffset At { get; private set; }

    public string? UserAgent { get; private set; }

    public static DeliveryEvent Create(Guid deliveryId, DeliveryEventKind kind, DateTimeOffset at, string? link = null, string? userAgent = null) =>
        new()
        {
            DeliveryId = deliveryId,
            Kind = kind,
            At = at,
            Link = Trim(link, MaxLinkLength),
            UserAgent = Trim(userAgent, MaxUserAgentLength),
        };

    private static string? Trim(string? value, int maxLength)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed))
        {
            return null;
        }

        return trimmed.Length > maxLength ? trimmed[..maxLength] : trimmed;
    }
}

public enum DeliveryEventKind
{
    Delivered,
    Opened,
    Clicked,
    Unsubscribed,
}
