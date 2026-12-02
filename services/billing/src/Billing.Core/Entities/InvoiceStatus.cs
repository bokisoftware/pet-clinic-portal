namespace Billing.Core.Entities;

public enum InvoiceStatus
{
    Draft,
    Issued,
    Paid,
    Void,
}

public sealed record InvoiceStatusChange(InvoiceStatus Status, DateTimeOffset OccurredAt, DateTimeOffset AnnouncedAt);
