using Billing.Application.Access;
using Billing.Application.Common;
using Billing.Application.Summaries;
using Billing.Domain.Invoices;

namespace Billing.Application.Invoices;

public interface IInvoiceQueries
{
    Task<PagedResult<Invoice>> ListAsync(Caller caller, InvoiceListFilter filter, CancellationToken cancellationToken);

    Task<Invoice?> FindVisibleAsync(Guid invoiceId, Caller caller, CancellationToken cancellationToken);

    Task<IReadOnlyList<InvoiceFigures>> FiguresAsync(Guid? clinicId, SummaryPeriod period, CancellationToken cancellationToken);
}
