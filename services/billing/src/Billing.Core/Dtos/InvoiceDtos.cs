using Billing.Core.Entities;

namespace Billing.Core.Dtos;

public sealed record AddInvoiceLineRequest(string? Code, string? Description, int? Quantity, long? UnitPriceCents);

public sealed record PayInvoiceRequest(string? Method);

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

public sealed record InvoicePageResponse(
    IReadOnlyList<InvoiceSummaryResponse> Items,
    int Total,
    int Page,
    int PageSize);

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

public sealed record InvoiceLineResponse(
    Guid Id,
    string? Code,
    string Description,
    int Quantity,
    long UnitPriceCents,
    long TotalCents);

public sealed record PaymentResponse(
    Guid Id,
    string Method,
    string Reference,
    long AmountCents,
    string Currency,
    DateTimeOffset PaidAt);
