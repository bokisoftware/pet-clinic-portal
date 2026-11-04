namespace Billing.Contracts.Invoices;

public sealed record InvoiceLineResponse(
    Guid Id,
    string? Code,
    string Description,
    int Quantity,
    long UnitPriceCents,
    long TotalCents);
