namespace Billing.Contracts.Invoices;

public sealed record InvoiceDetailResponse(
    Guid Id,
    string Number,
    InvoiceStatus Status,
    Guid ClinicId,
    string? ClinicName,
    Guid PetId,
    string PetName,
    Guid OwnerUserId,
    Guid AppointmentId,
    Guid? FollowUpOfInvoiceId,
    DateOnly ServiceDate,
    long TotalCents,
    string Currency,
    DateTimeOffset CreatedAt,
    DateTimeOffset? IssuedAt,
    DateTimeOffset? PaidAt,
    DateTimeOffset? VoidedAt,
    IReadOnlyList<InvoiceLineResponse> Lines,
    PaymentResponse? Payment);
