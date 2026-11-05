using Billing.Application.Access;
using Billing.Application.Common;
using Billing.Application.Invoices;
using Billing.Application.Summaries;
using Billing.Domain.Invoices;
using Microsoft.EntityFrameworkCore;

namespace Billing.Infrastructure.Persistence.Repositories;

internal sealed class InvoiceQueries(BillingDbContext db) : IInvoiceQueries
{
    public async Task<PagedResult<Invoice>> ListAsync(Caller caller, InvoiceListFilter filter, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(filter);
        var query = db.Invoices.AsNoTracking().VisibleTo(caller, filter.ClinicId);
        if (filter.Status is { } status)
        {
            query = query.Where(invoice => invoice.Status == status);
        }

        if (filter.PetId is { } petId)
        {
            query = query.Where(invoice => invoice.PetId == petId);
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(invoice => invoice.CreatedAt)
            .ThenByDescending(invoice => invoice.Number)
            .Skip((filter.Page - 1) * filter.PageSize)
            .Take(filter.PageSize)
            .ToListAsync(cancellationToken);
        return new PagedResult<Invoice>(items, total, filter.Page, filter.PageSize);
    }

    public async Task<IReadOnlyList<Invoice>> ListForPetAsync(Caller caller, Guid petId, CancellationToken cancellationToken) =>
        await db.Invoices
            .AsNoTracking()
            .VisibleTo(caller)
            .Where(invoice => invoice.PetId == petId)
            .OrderByDescending(invoice => invoice.CreatedAt)
            .ThenByDescending(invoice => invoice.Number)
            .ToListAsync(cancellationToken);

    public Task<Invoice?> FindVisibleAsync(Guid invoiceId, Caller caller, CancellationToken cancellationToken) =>
        db.Invoices
            .AsNoTracking()
            .VisibleTo(caller)
            .WithDetails()
            .FirstOrDefaultAsync(invoice => invoice.Id == invoiceId, cancellationToken);

    public async Task<IReadOnlyList<InvoiceFigures>> FiguresAsync(
        Guid? clinicId,
        SummaryPeriod period,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(period);
        var startsAt = period.EarliestInstant;
        var endsBefore = period.LatestInstant;
        var query = db.Invoices.AsNoTracking();
        if (clinicId is { } clinic)
        {
            query = query.Where(invoice => invoice.ClinicId == clinic);
        }

        return await query
            .Where(invoice =>
                (invoice.CreatedAt >= startsAt && invoice.CreatedAt < endsBefore)
                || (invoice.IssuedAt >= startsAt && invoice.IssuedAt < endsBefore)
                || (invoice.PaidAt >= startsAt && invoice.PaidAt < endsBefore))
            .Select(invoice => new InvoiceFigures(
                invoice.Status,
                invoice.Currency,
                invoice.TotalCents,
                invoice.CreatedAt,
                invoice.IssuedAt,
                invoice.PaidAt,
                invoice.ClinicTimezone))
            .ToListAsync(cancellationToken);
    }
}
