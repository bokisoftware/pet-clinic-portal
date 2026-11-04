namespace Billing.Application.Common;

public sealed record PagedResult<TItem>(IReadOnlyList<TItem> Items, int Total, int Page, int PageSize);
