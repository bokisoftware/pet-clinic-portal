namespace Billing.Contracts.Invoices;

public sealed record InvoiceSummaryResponse(
    Guid Id,
    string Number,
    InvoiceStatus Status,
    Guid ClinicId,
    string? ClinicName,
    Guid PetId,
    string PetName,
    Guid AppointmentId,
    Guid? FollowUpOfInvoiceId,
    long TotalCents,
    string Currency,
    DateTimeOffset? IssuedAt,
    DateTimeOffset? PaidAt,
    DateTimeOffset CreatedAt);
