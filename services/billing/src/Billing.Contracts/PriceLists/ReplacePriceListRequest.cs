using System.ComponentModel.DataAnnotations;

namespace Billing.Contracts.PriceLists;

public sealed record ReplacePriceListRequest(
    [property: MaxLength(PriceListLimits.Items)] IReadOnlyList<PriceListItemDto>? Items,
    [property: StringLength(3, MinimumLength = 3)] string? Currency = null);
