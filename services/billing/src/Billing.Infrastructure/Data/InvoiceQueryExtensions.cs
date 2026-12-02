using Billing.Core.Entities;
using Billing.Core.Models;
using Microsoft.EntityFrameworkCore;

namespace Billing.Infrastructure.Data;

internal static class InvoiceQueryExtensions
{
    public static IQueryable<Invoice> WithDetails(this IQueryable<Invoice> invoices) =>
        invoices
            .Include(invoice => invoice.Lines.OrderBy(line => line.Position))
            .Include(invoice => invoice.Payment)
            .AsSplitQuery();

    public static IQueryable<Invoice> Within(this IQueryable<Invoice> invoices, InvoiceScope scope)
    {
        if (scope.IsEmpty)
        {
            return invoices.Where(invoice => false);
        }

        if (scope.ClinicId is { } clinicId)
        {
            invoices = invoices.Where(invoice => invoice.ClinicId == clinicId);
        }

        if (scope.OwnerUserId is { } ownerUserId)
        {
            invoices = invoices.Where(invoice => invoice.OwnerUserId == ownerUserId);
        }

        return scope.HidesDrafts ? invoices.Where(invoice => invoice.Status != InvoiceStatus.Draft) : invoices;
    }
}
