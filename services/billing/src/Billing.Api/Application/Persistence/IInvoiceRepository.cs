using Billing.Api.Domain;

namespace Billing.Api.Application.Persistence;

public interface IInvoiceRepository
{
    Task<Invoice?> FindAsync(Guid invoiceId, CancellationToken cancellationToken);

    Task<bool> ExistsForAppointmentAsync(Guid appointmentId, CancellationToken cancellationToken);

    Task<Invoice?> FindDraftForPetOnDayAsync(Guid clinicId, Guid petId, DateOnly serviceDate, CancellationToken cancellationToken);

    Task<Invoice?> FindBilledForPetOnDayAsync(Guid clinicId, Guid petId, DateOnly serviceDate, CancellationToken cancellationToken);

    Task<bool> AnyForClinicAsync(Guid clinicId, CancellationToken cancellationToken);

    Task<IReadOnlyList<Invoice>> ListDraftsDueAsync(
        DateTimeOffset endedBefore,
        DateTimeOffset receivedBefore,
        int limit,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<Invoice>> ListIssuedBeforeAsync(
        DateTimeOffset issuedBefore,
        IReadOnlyCollection<Guid> exceptAppointmentIds,
        int limit,
        CancellationToken cancellationToken);

    void Add(Invoice invoice);
}
