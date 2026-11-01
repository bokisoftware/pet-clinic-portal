using System.Text.Json;
using Billing.Api.Application.Events;
using Billing.Api.Domain;

namespace Billing.Api.Application.Outbox;

public static class InvoiceEventFactory
{
    public static string EventTypeFor(InvoiceStatus status) => status switch
    {
        InvoiceStatus.Issued => EventTypes.InvoiceIssued,
        InvoiceStatus.Paid => EventTypes.InvoicePaid,
        InvoiceStatus.Void => EventTypes.InvoiceVoid,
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
            data);
    }

    public static OutboxMessage CreateMessage(Invoice invoice, InvoiceStatusChange change)
    {
        var cloudEvent = CreateEvent(invoice, change);
        return new OutboxMessage(
            cloudEvent.Id,
            EventTopics.Billing,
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
