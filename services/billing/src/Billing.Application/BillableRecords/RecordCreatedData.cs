using System.Text.Json;

namespace Billing.Application.BillableRecords;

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
