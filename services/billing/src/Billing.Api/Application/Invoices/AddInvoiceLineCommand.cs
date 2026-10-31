namespace Billing.Api.Application.Invoices;

public sealed record AddInvoiceLineCommand(string? Code, string? Description, int? Quantity, long? UnitPriceCents);
