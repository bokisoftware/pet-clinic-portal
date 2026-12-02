namespace Billing.Core.Interfaces;

public interface IInvoiceNumberAllocator
{
    Task<string> NextNumberAsync(Guid clinicId, string? clinicName, int year, CancellationToken cancellationToken);
}
