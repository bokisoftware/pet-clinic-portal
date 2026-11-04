namespace Campaigns.Application.IntegrationEvents;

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
