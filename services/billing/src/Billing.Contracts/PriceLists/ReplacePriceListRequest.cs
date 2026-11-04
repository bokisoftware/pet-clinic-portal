namespace Billing.Contracts.PriceLists;

public sealed record ReplacePriceListRequest(IReadOnlyList<PriceListItemDto>? Items);
