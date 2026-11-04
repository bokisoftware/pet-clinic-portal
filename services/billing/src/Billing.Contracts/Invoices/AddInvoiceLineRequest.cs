namespace Billing.Contracts.Invoices;

public sealed record AddInvoiceLineRequest(string? Code, string? Description, int? Quantity, long? UnitPriceCents);
