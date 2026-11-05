using System.ComponentModel.DataAnnotations;

namespace Billing.Contracts.PriceLists;

public sealed record PriceListItemDto(
    [property: MinLength(1), MaxLength(PriceListLimits.Code), RegularExpression(PriceListLimits.CodePattern)] string Code,
    [property: MinLength(1), MaxLength(PriceListLimits.Name)] string Name,
    [property: Range(0, PriceListLimits.UnitPriceCents)] long UnitPriceCents);
