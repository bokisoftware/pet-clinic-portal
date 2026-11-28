using Billing.Application.BillableRecords;
using Billing.Domain.BillableRecords;
using Microsoft.EntityFrameworkCore;

namespace Billing.Infrastructure.Persistence.Repositories;

internal sealed class EfBillableRecordRepository(BillingDbContext db) : IBillableRecordRepository
{
    public async Task<bool> ExistsAsync(string sourceKey, CancellationToken cancellationToken) =>
        db.BillableRecords.Local.Any(record => record.SourceKey == sourceKey)
        || await db.BillableRecords.AnyAsync(record => record.SourceKey == sourceKey, cancellationToken);

    public async Task<IReadOnlyList<BillableRecord>> ListUnattachedForPetBetweenAsync(
        Guid clinicId,
        Guid petId,
        DateTimeOffset from,
        DateTimeOffset before,
        CancellationToken cancellationToken) =>
        await db.BillableRecords
            .Where(record => record.ClinicId == clinicId
                && record.PetId == petId
                && record.OccurredAt >= from
                && record.OccurredAt < before
                && record.InvoiceId == null)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<BillableRecord>> ListForRecordAsync(Guid recordId, CancellationToken cancellationToken) =>
        await db.BillableRecords.Where(record => record.RecordId == recordId).ToListAsync(cancellationToken);

    public void Add(BillableRecord record) => db.BillableRecords.Add(record);

    public void Remove(BillableRecord record) => db.BillableRecords.Remove(record);
}
