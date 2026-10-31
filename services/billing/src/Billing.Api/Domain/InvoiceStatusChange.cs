namespace Billing.Api.Domain;

public sealed record InvoiceStatusChange(InvoiceStatus Status, DateTimeOffset OccurredAt, DateTimeOffset AnnouncedAt);
