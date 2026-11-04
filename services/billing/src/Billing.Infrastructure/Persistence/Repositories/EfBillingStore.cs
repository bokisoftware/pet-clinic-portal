using Billing.Application.BillableRecords;
using Billing.Application.Invoices;
using Billing.Application.Persistence;
using Billing.Application.PriceLists;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;
using PetPortal.BuildingBlocks.Infrastructure.Persistence;

namespace Billing.Infrastructure.Persistence.Repositories;

internal sealed class EfBillingStore(BillingDbContext db) : IBillingStore
{
    public IInvoiceRepository Invoices { get; } = new EfInvoiceRepository(db);

    public IPriceListRepository PriceLists { get; } = new EfPriceListRepository(db);

    public IBillableRecordRepository BillableRecords { get; } = new EfBillableRecordRepository(db);

    public IProcessedEventLog ProcessedEvents { get; } = new EfProcessedEventLog(db);

    public IInvoiceNumberAllocator InvoiceNumbers { get; } = new PostgresInvoiceNumberAllocator(db);

    public async Task<TResult> InTransactionAsync<TResult>(
        Func<CancellationToken, Task<TResult>> work,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(work);
        if (db.Database.CurrentTransaction is not null)
        {
            return await work(cancellationToken);
        }

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var result = await work(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return result;
        }
        catch
        {
            db.ChangeTracker.Clear();
            throw;
        }
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken) => db.SaveChangesAsync(cancellationToken);
}
