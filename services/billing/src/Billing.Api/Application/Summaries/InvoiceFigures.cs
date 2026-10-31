using Billing.Api.Domain;

namespace Billing.Api.Application.Summaries;

public sealed record InvoiceFigures(
    InvoiceStatus Status,
    string Currency,
    long TotalCents,
    DateTimeOffset CreatedAt,
    DateTimeOffset? IssuedAt,
    DateTimeOffset? PaidAt,
    string? ClinicTimezone = null)
{
    public DateOnly? LocalDate(DateTimeOffset? moment) =>
        moment is { } value ? ClinicTimeZone.LocalDate(value, ClinicTimezone) : null;
}
