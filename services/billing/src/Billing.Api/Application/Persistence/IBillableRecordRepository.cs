using Billing.Api.Domain;

namespace Billing.Api.Application.Persistence;

public interface IBillableRecordRepository
{
    Task<bool> ExistsAsync(string sourceKey, CancellationToken cancellationToken);

    Task<IReadOnlyList<BillableRecord>> ListUnattachedForPetOnDayAsync(Guid petId, DateOnly serviceDate, CancellationToken cancellationToken);

    void Add(BillableRecord record);
}
