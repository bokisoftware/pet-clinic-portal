namespace Billing.Core.Dtos;

public static class InvoiceEvents
{
    public const string Topic = "petportal.billing";
    public const string Source = "/petportal/billing";
    public const string Issued = "petportal.invoice.issued.v1";
    public const string Paid = "petportal.invoice.paid.v1";
    public const string Void = "petportal.invoice.void.v1";
}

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
