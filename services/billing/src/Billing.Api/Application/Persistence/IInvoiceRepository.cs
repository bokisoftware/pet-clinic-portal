using Billing.Api.Domain;

namespace Billing.Api.Application.Persistence;

public interface IInvoiceRepository
{
    Task<Invoice?> FindAsync(Guid invoiceId, CancellationToken cancellationToken);

    Task<bool> ExistsForAppointmentAsync(Guid appointmentId, CancellationToken cancellationToken);

    Task<Invoice?> FindDraftForPetOnDayAsync(Guid petId, DateOnly serviceDate, CancellationToken cancellationToken);

    Task<IReadOnlyList<Invoice>> ListDraftsEndedBeforeAsync(DateTimeOffset endedBefore, int limit, CancellationToken cancellationToken);

    Task<IReadOnlyList<Invoice>> ListIssuedBeforeAsync(DateTimeOffset issuedBefore, int limit, CancellationToken cancellationToken);

    void Add(Invoice invoice);
}
