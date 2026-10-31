namespace Billing.Api.Http.Contracts;

public sealed record PriceListItemDto(string Code, string Name, long UnitPriceCents);

public sealed record PriceListResponse(
    Guid ClinicId,
    string? ClinicName,
    string? ClinicTimezone,
    string Currency,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<PriceListItemDto> Items);

public sealed record ReplacePriceListRequest(IReadOnlyList<PriceListItemDto>? Items);
