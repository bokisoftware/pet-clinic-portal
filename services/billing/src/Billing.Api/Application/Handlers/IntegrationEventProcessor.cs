using Billing.Api.Application.Events;
using Billing.Api.Application.Persistence;

namespace Billing.Api.Application.Handlers;

public sealed class IntegrationEventProcessor(
    IBillingStore store,
    AppointmentBillingHandler appointmentHandler,
    RecordBillingHandler recordHandler,
    TimeProvider timeProvider)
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

    private Task DispatchAsync(CloudEventEnvelope envelope, CancellationToken cancellationToken) =>
        EventTypes.IsAppointment(envelope.Type)
            ? appointmentHandler.HandleAsync(envelope, cancellationToken)
            : recordHandler.HandleAsync(envelope, cancellationToken);
}
