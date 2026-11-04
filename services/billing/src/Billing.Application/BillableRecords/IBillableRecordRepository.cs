using Billing.Domain.BillableRecords;

namespace Billing.Application.BillableRecords;

public interface IBillableRecordRepository
{
    Task<bool> ExistsAsync(string sourceKey, CancellationToken cancellationToken);

    Task<IReadOnlyList<BillableRecord>> ListUnattachedForPetBetweenAsync(
        Guid clinicId,
        Guid petId,
        DateTimeOffset from,
        DateTimeOffset before,
        CancellationToken cancellationToken);

    void Add(BillableRecord record);
}
