namespace Campaigns.Application.IntegrationEvents;

public sealed record NotificationReadData
{
    public required Guid NotificationId { get; init; }

    public required Guid UserId { get; init; }

    public required Guid DeliveryId { get; init; }

    public required DateTimeOffset At { get; init; }
}
