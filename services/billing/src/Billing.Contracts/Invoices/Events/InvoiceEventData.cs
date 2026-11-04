namespace Billing.Contracts.Invoices.Events;

public sealed record InvoiceEventData(
    Guid InvoiceId,
    string InvoiceNumber,
    Guid AppointmentId,
    Guid ClinicId,
    Guid PetId,
    Guid OwnerUserId,
    string Status,
    long TotalCents,
    string Currency,
    DateTimeOffset? IssuedAt);
