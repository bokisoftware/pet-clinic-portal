namespace Billing.Api.Domain;

public sealed record InvoiceHeader(
    Guid InvoiceId,
    string Number,
    Guid ClinicId,
    Guid AppointmentId,
    Guid PetId,
    string PetName,
    Guid OwnerUserId,
    string Currency,
    DateOnly ServiceDate,
    DateTimeOffset AppointmentEndsAt);
