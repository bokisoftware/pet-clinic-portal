using System.Security.Cryptography;

namespace Campaigns.Core.Entities;

public sealed class Delivery
{
    public const int TokenLength = 32;
    public const int MaxErrorLength = 1000;
    public const int MaxEmailLength = 320;
    public const int MaxDisplayNameLength = 200;

    private Delivery()
    {
        DisplayName = string.Empty;
        Token = string.Empty;
    }

    public Guid Id { get; private set; }

    public Guid CampaignId { get; private set; }

    public Guid UserId { get; private set; }

    public string? Email { get; private set; }

    public string DisplayName { get; private set; }

    public DeliveryChannel Channel { get; private set; }

    public DeliveryStatus Status { get; private set; }

    public DateTimeOffset? SentAt { get; private set; }

    public string? Error { get; private set; }

    public string Token { get; private set; }

    public bool IsTest { get; private set; }

    public static Delivery Create(Guid campaignId, Guid userId, string? email, string displayName, DeliveryChannel channel, bool isTest = false)
    {
        return new Delivery
        {
            Id = Guid.NewGuid(),
            CampaignId = campaignId,
            UserId = userId,
            Email = Trim(email, MaxEmailLength),
            DisplayName = Trim(displayName, MaxDisplayNameLength) ?? string.Empty,
            Channel = channel,
            Status = DeliveryStatus.Pending,
            Token = NewToken(),
            IsTest = isTest,
        };
    }

    public static string NewToken() =>
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(TokenLength * 3 / 4))
            .Replace('+', '-')
            .Replace('/', '_');

    public void MarkSent(DateTimeOffset at)
    {
        Status = DeliveryStatus.Sent;
        SentAt = at;
        Error = null;
    }

    public void MarkFailed(string error, DateTimeOffset at)
    {
        Status = DeliveryStatus.Failed;
        SentAt = at;
        Error = Trim(error, MaxErrorLength);
    }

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

public enum DeliveryStatus
{
    Pending,
    Sent,
    Failed,
}

public enum DeliveryChannel
{
    InApp,
    Email,
}
