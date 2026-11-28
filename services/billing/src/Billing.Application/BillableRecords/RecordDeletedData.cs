namespace Billing.Application.BillableRecords;

public sealed record RecordDeletedData
{
    public required Guid RecordId { get; init; }

    public required Guid PetId { get; init; }

    public required Guid ClinicId { get; init; }

    public required string Kind { get; init; }
}
