using Billing.Api.Domain;

namespace Billing.Api.Application.Persistence;

public interface IBillableRecordRepository
{
    Task<bool> ExistsAsync(string sourceKey, CancellationToken cancellationToken);

    Task<IReadOnlyList<BillableRecord>> ListUnattachedForPetBetweenAsync(
        Guid petId,
        DateTimeOffset from,
        DateTimeOffset before,
        CancellationToken cancellationToken);

    void Add(BillableRecord record);
}
