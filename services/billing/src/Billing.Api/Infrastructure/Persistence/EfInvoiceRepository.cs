using Billing.Api.Application.Persistence;
using Billing.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace Billing.Api.Infrastructure.Persistence;

internal sealed class EfInvoiceRepository(BillingDbContext db) : IInvoiceRepository
{
    private IQueryable<Invoice> InvoicesWithDetails =>
        db.Invoices
            .Include(invoice => invoice.Lines.OrderBy(line => line.Position))
            .Include(invoice => invoice.Payment)
            .AsSplitQuery();

    public Task<Invoice?> FindAsync(Guid invoiceId, CancellationToken cancellationToken) =>
        InvoicesWithDetails.FirstOrDefaultAsync(invoice => invoice.Id == invoiceId, cancellationToken);

    public Task<bool> ExistsForAppointmentAsync(Guid appointmentId, CancellationToken cancellationToken) =>
        db.Invoices.AnyAsync(invoice => invoice.AppointmentId == appointmentId, cancellationToken);

    public Task<Invoice?> FindDraftForPetOnDayAsync(Guid petId, DateOnly serviceDate, CancellationToken cancellationToken) =>
        InvoicesWithDetails
            .Where(invoice => invoice.PetId == petId
                && invoice.ServiceDate == serviceDate
                && invoice.Status == InvoiceStatus.Draft)
            .OrderBy(invoice => invoice.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyList<Invoice>> ListDraftsEndedBeforeAsync(
        DateTimeOffset endedBefore,
        int limit,
        CancellationToken cancellationToken) =>
        await InvoicesWithDetails
            .Where(invoice => invoice.Status == InvoiceStatus.Draft && invoice.AppointmentEndsAt <= endedBefore)
            .OrderBy(invoice => invoice.AppointmentEndsAt)
            .Take(limit)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<Invoice>> ListIssuedBeforeAsync(
        DateTimeOffset issuedBefore,
        int limit,
        CancellationToken cancellationToken) =>
        await InvoicesWithDetails
            .Where(invoice => invoice.Status == InvoiceStatus.Issued && invoice.IssuedAt <= issuedBefore)
            .OrderBy(invoice => invoice.IssuedAt)
            .Take(limit)
            .ToListAsync(cancellationToken);

    public void Add(Invoice invoice) => db.Invoices.Add(invoice);
}
