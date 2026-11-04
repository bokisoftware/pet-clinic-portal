namespace Billing.Contracts.PriceLists;

public sealed record PriceListResponse(
    Guid ClinicId,
    string? ClinicName,
    string? ClinicTimezone,
    string Currency,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<PriceListItemDto> Items);
