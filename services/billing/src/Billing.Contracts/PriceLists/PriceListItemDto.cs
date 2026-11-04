namespace Billing.Contracts.PriceLists;

public sealed record PriceListItemDto(string Code, string Name, long UnitPriceCents);
