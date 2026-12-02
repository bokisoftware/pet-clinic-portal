namespace Billing.Core.Models;

public sealed record AddInvoiceLineCommand(string? Code, string? Description, int? Quantity, long? UnitPriceCents);

public sealed record ReplacePriceListCommand(IReadOnlyList<ReplacePriceListItem>? Items, string? Currency);

public sealed record ReplacePriceListItem(string? Code, string? Name, long UnitPriceCents);
