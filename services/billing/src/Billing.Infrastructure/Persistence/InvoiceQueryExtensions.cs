using Billing.Domain.Invoices;
using Microsoft.EntityFrameworkCore;

namespace Billing.Infrastructure.Persistence;

internal static class InvoiceQueryExtensions
{
    public static IQueryable<Invoice> WithDetails(this IQueryable<Invoice> invoices) =>
        invoices
            .Include(invoice => invoice.Lines.OrderBy(line => line.Position))
            .Include(invoice => invoice.Payment)
            .AsSplitQuery();
}
