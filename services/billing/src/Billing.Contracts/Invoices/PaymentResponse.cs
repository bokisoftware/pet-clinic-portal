namespace Billing.Contracts.Invoices;

public sealed record PaymentResponse(
    Guid Id,
    string Method,
    string Reference,
    long AmountCents,
    string Currency,
    DateTimeOffset PaidAt);
