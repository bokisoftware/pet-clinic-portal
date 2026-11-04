using System.Text.Json;
using Billing.Contracts.Invoices.Events;
using Billing.Domain.Invoices;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;
using PetPortal.BuildingBlocks.Application.Outbox;

namespace Billing.Application.Invoices;

public static class InvoiceEventFactory
{
    public static string EventTypeFor(InvoiceStatus status) => status switch
    {
        InvoiceStatus.Issued => InvoiceEvents.Issued,
        InvoiceStatus.Paid => InvoiceEvents.Paid,
        InvoiceStatus.Void => InvoiceEvents.Void,
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, "Drafts do not publish events."),
    };

    public static OutgoingCloudEvent<InvoiceEventData> CreateEvent(Invoice invoice, InvoiceStatusChange change)
    {
        ArgumentNullException.ThrowIfNull(invoice);
        ArgumentNullException.ThrowIfNull(change);
        var data = new InvoiceEventData(
            invoice.Id,
            invoice.Number,
            invoice.AppointmentId,
            invoice.ClinicId,
            invoice.PetId,
            invoice.OwnerUserId,
            change.Status.ToName(),
            invoice.TotalCents,
            invoice.Currency,
            invoice.IssuedAt);
        return new OutgoingCloudEvent<InvoiceEventData>(
            Guid.NewGuid(),
            EventTypeFor(change.Status),
            change.AnnouncedAt,
            invoice.Id.ToString(),
            data,
            InvoiceEvents.Source);
    }

    public static OutboxMessage CreateMessage(Invoice invoice, InvoiceStatusChange change)
    {
        var cloudEvent = CreateEvent(invoice, change);
        return new OutboxMessage(
            cloudEvent.Id,
            InvoiceEvents.Topic,
            cloudEvent.Subject,
            cloudEvent.Type,
            JsonSerializer.Serialize(cloudEvent, EventJson.Options),
            cloudEvent.Time,
            TraceParent.Current());
    }

    public static IReadOnlyList<OutboxMessage> DrainMessages(IEnumerable<Invoice> invoices) =>
        invoices
            .SelectMany(invoice => invoice.DrainStatusChanges().Select(change => CreateMessage(invoice, change)))
            .ToList();
}
