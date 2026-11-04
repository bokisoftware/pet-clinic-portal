using Billing.Application.BillableRecords;
using Billing.Application.Invoices;
using Billing.Application.PriceLists;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;

namespace Billing.Application.Persistence;

public interface IBillingStore
{
    IInvoiceRepository Invoices { get; }

    IPriceListRepository PriceLists { get; }

    IBillableRecordRepository BillableRecords { get; }

    IProcessedEventLog ProcessedEvents { get; }

    IInvoiceNumberAllocator InvoiceNumbers { get; }

    Task<TResult> InTransactionAsync<TResult>(Func<CancellationToken, Task<TResult>> work, CancellationToken cancellationToken);

    Task SaveChangesAsync(CancellationToken cancellationToken);
}
