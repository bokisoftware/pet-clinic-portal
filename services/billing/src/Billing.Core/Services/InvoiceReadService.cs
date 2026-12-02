using Billing.Core.Entities;
using Billing.Core.Interfaces;
using Billing.Core.Models;

namespace Billing.Core.Services;

public sealed class InvoiceReadService(IInvoiceQueries queries)
{
    public Task<PagedResult<Invoice>> ListAsync(Caller caller, InvoiceListFilter filter, CancellationToken cancellationToken) =>
        queries.ListAsync(InvoiceAccess.Scope(caller, filter.ClinicId), filter, cancellationToken);

    public Task<IReadOnlyList<Invoice>> ListForPetAsync(Caller caller, Guid petId, CancellationToken cancellationToken) =>
        queries.ListForPetAsync(InvoiceAccess.Scope(caller), petId, cancellationToken);

    public async Task<Invoice> GetAsync(Caller caller, Guid invoiceId, CancellationToken cancellationToken) =>
        await queries.FindAsync(invoiceId, InvoiceAccess.Scope(caller), cancellationToken)
        ?? throw NotFound.Invoice(invoiceId);
}
