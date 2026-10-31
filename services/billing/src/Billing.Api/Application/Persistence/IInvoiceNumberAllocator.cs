namespace Billing.Api.Application.Persistence;

public interface IInvoiceNumberAllocator
{
    Task<long> NextAsync(Guid clinicId, int year, CancellationToken cancellationToken);
}
