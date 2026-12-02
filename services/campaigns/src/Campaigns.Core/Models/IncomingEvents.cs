namespace Campaigns.Core.Models;

public sealed record AppointmentEventData
{
    public required Guid AppointmentId { get; init; }

    public required Guid ClinicId { get; init; }

    public string? ClinicName { get; init; }

    public string? ClinicTimezone { get; init; }

    public required string PetName { get; init; }

    public required Guid OwnerUserId { get; init; }

    public required DateTimeOffset StartsAt { get; init; }
}

public sealed record InvoiceEventData
{
    public required Guid InvoiceId { get; init; }

    public required string InvoiceNumber { get; init; }

    public required Guid ClinicId { get; init; }

    public required Guid OwnerUserId { get; init; }

    public required long TotalCents { get; init; }

    public required string Currency { get; init; }
}

public sealed record NotificationReadData
{
    public required Guid NotificationId { get; init; }

    public required Guid UserId { get; init; }

    public required Guid DeliveryId { get; init; }

    public required DateTimeOffset At { get; init; }
}
