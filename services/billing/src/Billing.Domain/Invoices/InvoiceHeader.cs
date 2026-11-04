namespace Billing.Domain.Invoices;

public sealed record InvoiceHeader(
    Guid InvoiceId,
    string Number,
    Guid ClinicId,
    string? ClinicName,
    string? ClinicTimezone,
    Guid AppointmentId,
    Guid PetId,
    string PetName,
    Guid OwnerUserId,
    string Currency,
    DateOnly ServiceDate,
    DateTimeOffset AppointmentEndsAt);
