using Billing.Application.Invoices;
using Billing.Domain.Invoices;
using Microsoft.EntityFrameworkCore;

namespace Billing.Infrastructure.Persistence.Repositories;

internal sealed class EfInvoiceRepository(BillingDbContext db) : IInvoiceRepository
{
    private IQueryable<Invoice> InvoicesWithDetails => db.Invoices.WithDetails();

    public Task<Invoice?> FindAsync(Guid invoiceId, CancellationToken cancellationToken) =>
        InvoicesWithDetails.FirstOrDefaultAsync(invoice => invoice.Id == invoiceId, cancellationToken);

    public Task<bool> ExistsForAppointmentAsync(Guid appointmentId, CancellationToken cancellationToken) =>
        db.Invoices.AnyAsync(
            invoice => invoice.AppointmentId == appointmentId && invoice.FollowUpOfInvoiceId == null,
            cancellationToken);

    public Task<Invoice?> FindBilledForPetOnDayAsync(Guid clinicId, Guid petId, DateOnly serviceDate, CancellationToken cancellationToken) =>
        db.Invoices
            .Where(invoice => invoice.ClinicId == clinicId
                && invoice.PetId == petId
                && invoice.ServiceDate == serviceDate
                && (invoice.Status == InvoiceStatus.Issued || invoice.Status == InvoiceStatus.Paid))
            .OrderBy(invoice => invoice.FollowUpOfInvoiceId == null ? 0 : 1)
            .ThenBy(invoice => invoice.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

    public Task<bool> AnyForClinicAsync(Guid clinicId, CancellationToken cancellationToken) =>
        db.Invoices.AnyAsync(invoice => invoice.ClinicId == clinicId, cancellationToken);

    public Task<Invoice?> FindDraftForPetOnDayAsync(Guid clinicId, Guid petId, DateOnly serviceDate, CancellationToken cancellationToken) =>
        InvoicesWithDetails
            .Where(invoice => invoice.ClinicId == clinicId
                && invoice.PetId == petId
                && invoice.ServiceDate == serviceDate
                && invoice.Status == InvoiceStatus.Draft)
            .OrderBy(invoice => invoice.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyList<Invoice>> ListDraftsDueAsync(
        DateTimeOffset endedBefore,
        DateTimeOffset receivedBefore,
        int limit,
        CancellationToken cancellationToken) =>
        await InvoicesWithDetails
            .Where(invoice => invoice.Status == InvoiceStatus.Draft
                && invoice.AppointmentEndsAt <= endedBefore
                && invoice.ReceivedAt <= receivedBefore)
            .OrderBy(invoice => invoice.AppointmentEndsAt)
            .Take(limit)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<Invoice>> ListIssuedBeforeAsync(
        DateTimeOffset issuedBefore,
        IReadOnlyCollection<Guid> exceptAppointmentIds,
        int limit,
        CancellationToken cancellationToken) =>
        await InvoicesWithDetails
            .Where(invoice => invoice.Status == InvoiceStatus.Issued
                && invoice.IssuedAt <= issuedBefore
                && !exceptAppointmentIds.Contains(invoice.AppointmentId))
            .OrderBy(invoice => invoice.IssuedAt)
            .Take(limit)
            .ToListAsync(cancellationToken);

    public void Add(Invoice invoice) => db.Invoices.Add(invoice);
}
