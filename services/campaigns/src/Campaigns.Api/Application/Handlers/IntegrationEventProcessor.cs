using Campaigns.Api.Application.Events;
using Campaigns.Api.Application.Persistence;
using Campaigns.Api.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Campaigns.Api.Application.Handlers;

public sealed class IntegrationEventProcessor(
    ICampaignStore store,
    TransactionalMail mail,
    IOptions<CampaignsOptions> options,
    TimeProvider timeProvider)
{
    public async Task<EventProcessingOutcome> ProcessAsync(CloudEventEnvelope envelope, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(envelope);
        if (!EventTypes.IsHandled(envelope.Type))
        {
            return EventProcessingOutcome.Skipped;
        }

        if (await store.ProcessedEvents.AnyAsync(processed => processed.EventId == envelope.Id, cancellationToken))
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
        var delivery = await store.Deliveries.AsNoTracking().FirstOrDefaultAsync(
            candidate => candidate.Id == data.DeliveryId && candidate.UserId == data.UserId && candidate.Channel == DeliveryChannel.InApp,
            cancellationToken);
        if (delivery is null)
        {
            return;
        }

        var seen = await store.DeliveryEvents.AnyAsync(
            item => item.DeliveryId == delivery.Id && item.Kind == DeliveryEventKind.Opened,
            cancellationToken);
        if (!seen)
        {
            store.DeliveryEvents.Add(DeliveryEvent.Create(delivery.Id, DeliveryEventKind.Opened, data.At));
        }
    }
}
