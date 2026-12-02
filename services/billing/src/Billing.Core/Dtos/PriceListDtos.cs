using System.ComponentModel.DataAnnotations;
using Billing.Core.Constants;

namespace Billing.Core.Dtos;

public sealed record ReplacePriceListRequest(
    [property: MaxLength(PriceListLimits.Items)] IReadOnlyList<PriceListItemDto>? Items,
    [property: StringLength(3, MinimumLength = 3)] string? Currency = null);

public sealed record PriceListResponse(
    Guid ClinicId,
    string? ClinicName,
    string? ClinicTimezone,
    string Currency,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<PriceListItemDto> Items);

public sealed record PriceListItemDto(
    [property: MinLength(1), MaxLength(PriceListLimits.Code), RegularExpression(PriceListLimits.CodePattern)] string Code,
    [property: MinLength(1), MaxLength(PriceListLimits.Name)] string Name,
    [property: Range(0, PriceListLimits.UnitPriceCents)] long UnitPriceCents);
