using Billing.Core.Entities;
using Billing.Core.Models;

namespace Billing.Core.Interfaces;

public interface IInvoiceQueries
{
    Task<PagedResult<Invoice>> ListAsync(InvoiceScope scope, InvoiceListFilter filter, CancellationToken cancellationToken);

    Task<IReadOnlyList<Invoice>> ListForPetAsync(InvoiceScope scope, Guid petId, CancellationToken cancellationToken);

    Task<Invoice?> FindAsync(Guid invoiceId, InvoiceScope scope, CancellationToken cancellationToken);

    Task<IReadOnlyList<InvoiceFigures>> FiguresAsync(Guid? clinicId, SummaryPeriod period, CancellationToken cancellationToken);
}
