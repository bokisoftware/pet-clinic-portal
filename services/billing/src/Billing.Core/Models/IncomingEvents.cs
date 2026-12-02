using System.Text.Json;

namespace Billing.Core.Models;

public sealed record AppointmentEventData
{
    public required Guid AppointmentId { get; init; }

    public required Guid ClinicId { get; init; }

    public string? ClinicName { get; init; }

    public required string ClinicTimezone { get; init; }

    public required Guid PetId { get; init; }

    public required string PetName { get; init; }

    public required Guid OwnerUserId { get; init; }

    public required Guid VetUserId { get; init; }

    public required DateTimeOffset StartsAt { get; init; }

    public required DateTimeOffset EndsAt { get; init; }

    public required string Status { get; init; }
}

public sealed record RecordCreatedData
{
    public required Guid RecordId { get; init; }

    public required Guid PetId { get; init; }

    public required Guid ClinicId { get; init; }

    public required Guid OwnerUserId { get; init; }

    public required string Kind { get; init; }

    public required DateTimeOffset OccurredAt { get; init; }

    public required JsonElement Data { get; init; }
}

public sealed record RecordDeletedData
{
    public required Guid RecordId { get; init; }

    public required Guid PetId { get; init; }

    public required Guid ClinicId { get; init; }

    public required string Kind { get; init; }
}
