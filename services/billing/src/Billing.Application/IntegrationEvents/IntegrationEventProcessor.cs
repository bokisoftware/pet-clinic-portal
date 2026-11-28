using Billing.Application.Appointments;
using Billing.Application.BillableRecords;
using Billing.Application.Persistence;
using PetPortal.Messaging.Abstractions.IntegrationEvents;

namespace Billing.Application.IntegrationEvents;

public sealed class IntegrationEventProcessor(
    IBillingStore store,
    AppointmentBillingHandler appointmentHandler,
    RecordBillingHandler recordHandler,
    RecordRemovalHandler removalHandler,
    TimeProvider timeProvider) : IIntegrationEventProcessor
{
    public async Task<EventProcessingOutcome> ProcessAsync(CloudEventEnvelope envelope, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(envelope);
        if (!EventTypes.IsHandled(envelope.Type))
        {
            return EventProcessingOutcome.Skipped;
        }

        return await store.InTransactionAsync(
            async token =>
            {
                if (await store.ProcessedEvents.ContainsAsync(envelope.Id, token))
                {
                    return EventProcessingOutcome.Duplicate;
                }

                await DispatchAsync(envelope, token);
                store.ProcessedEvents.Add(new ProcessedEvent(envelope.Id, envelope.Type, timeProvider.GetUtcNow()));
                await store.SaveChangesAsync(token);
                return EventProcessingOutcome.Applied;
            },
            cancellationToken);
    }

    private Task DispatchAsync(CloudEventEnvelope envelope, CancellationToken cancellationToken)
    {
        if (EventTypes.IsAppointment(envelope.Type))
        {
            return appointmentHandler.HandleAsync(envelope, cancellationToken);
        }

        return EventTypes.IsRecordDeleted(envelope.Type)
            ? removalHandler.HandleAsync(envelope, cancellationToken)
            : recordHandler.HandleAsync(envelope, cancellationToken);
    }
}
