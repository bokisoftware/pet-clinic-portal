namespace Billing.Api.Http.Contracts;

public sealed record AddInvoiceLineRequest(string? Code, string? Description, int? Quantity, long? UnitPriceCents);

public sealed record PayInvoiceRequest(string? Method);
