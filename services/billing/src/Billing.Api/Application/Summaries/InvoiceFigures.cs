using Billing.Api.Domain;

namespace Billing.Api.Application.Summaries;

public sealed record InvoiceFigures(
    InvoiceStatus Status,
    string Currency,
    long TotalCents,
    DateTimeOffset CreatedAt,
    DateTimeOffset? IssuedAt,
    DateTimeOffset? PaidAt);
