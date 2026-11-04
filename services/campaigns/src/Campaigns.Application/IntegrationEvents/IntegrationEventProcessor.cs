using Campaigns.Application.Mail;
using Campaigns.Application.Persistence;
using Campaigns.Domain.Deliveries;
using Microsoft.Extensions.Options;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;

namespace Campaigns.Application.IntegrationEvents;

public sealed class IntegrationEventProcessor(
    ICampaignStore store,
    TransactionalMail mail,
    IOptions<CampaignsOptions> options,
    TimeProvider timeProvider) : IIntegrationEventProcessor
{
    public async Task<EventProcessingOutcome> ProcessAsync(CloudEventEnvelope envelope, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(envelope);
        if (!EventTypes.IsHandled(envelope.Type))
        {
            return EventProcessingOutcome.Skipped;
        }

        if (await store.ProcessedEvents.ContainsAsync(envelope.Id, cancellationToken))
        {
            return EventProcessingOutcome.Duplicate;
        }

        var outcome = await ApplyAsync(envelope, cancellationToken);
        store.ProcessedEvents.Add(new ProcessedEvent(envelope.Id, envelope.Type, timeProvider.GetUtcNow()));
        await store.SaveChangesAsync(cancellationToken);
        return outcome;
    }

    private async Task<EventProcessingOutcome> ApplyAsync(CloudEventEnvelope envelope, CancellationToken cancellationToken)
    {
        if (envelope.Type == EventTypes.NotificationRead)
        {
            await MarkReadAsync(CloudEventParser.ReadData<NotificationReadData>(envelope), cancellationToken);
            return EventProcessingOutcome.Applied;
        }

        if (envelope.Time < timeProvider.GetUtcNow() - TimeSpan.FromDays(options.Value.TransactionalFreshnessDays))
        {
            return EventProcessingOutcome.Stale;
        }

        var sent = envelope.Type switch
        {
            EventTypes.AppointmentConfirmed => await mail.AppointmentConfirmedAsync(CloudEventParser.ReadData<AppointmentEventData>(envelope), cancellationToken),
            EventTypes.AppointmentReminder => await mail.AppointmentReminderAsync(CloudEventParser.ReadData<AppointmentEventData>(envelope), cancellationToken),
            _ => await mail.InvoiceIssuedAsync(CloudEventParser.ReadData<InvoiceEventData>(envelope), cancellationToken),
        };
        return sent ? EventProcessingOutcome.Applied : EventProcessingOutcome.Skipped;
    }

    private async Task MarkReadAsync(NotificationReadData data, CancellationToken cancellationToken)
    {
        var delivery = await store.Deliveries.FindInAppForUserAsync(data.DeliveryId, data.UserId, cancellationToken);
        if (delivery is null)
        {
            return;
        }

        var seen = await store.DeliveryEvents.HasOpenedAsync(delivery.Id, cancellationToken);
        if (!seen)
        {
            store.DeliveryEvents.Add(DeliveryEvent.Create(delivery.Id, DeliveryEventKind.Opened, data.At));
        }
    }
}
