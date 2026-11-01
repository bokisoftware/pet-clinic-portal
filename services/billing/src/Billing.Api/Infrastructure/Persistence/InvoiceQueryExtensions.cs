using Billing.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace Billing.Api.Infrastructure.Persistence;

internal static class InvoiceQueryExtensions
{
    public static IQueryable<Invoice> WithDetails(this IQueryable<Invoice> invoices) =>
        invoices
            .Include(invoice => invoice.Lines.OrderBy(line => line.Position))
            .Include(invoice => invoice.Payment)
            .AsSplitQuery();
}
