namespace Billing.Domain.Invoices;

public sealed record InvoiceStatusChange(InvoiceStatus Status, DateTimeOffset OccurredAt, DateTimeOffset AnnouncedAt);
