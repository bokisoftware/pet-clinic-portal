namespace Billing.Application.Invoices;

public interface IInvoiceNumberAllocator
{
    Task<long> NextAsync(Guid clinicId, int year, CancellationToken cancellationToken);
}
