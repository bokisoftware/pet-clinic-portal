using Billing.Core.Constants;
using Billing.Core.Interfaces;
using PetPortal.Messaging.Abstractions.IntegrationEvents;

namespace Billing.Core.Services;

public sealed class IntegrationEventProcessor(
    IBillingStore store,
    AppointmentBillingHandler appointmentHandler,
    RecordBillingHandler recordHandler,
    RecordRemovalHandler removalHandler,
    TimeProvider timeProvider) : IIntegrationEventProcessor
{
    public async Task<EventProcessingOutcome> ProcessAsync(CloudEventEnvelope envelope, CancellationToken cancellationToken)
    {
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
