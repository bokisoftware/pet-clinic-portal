namespace Billing.Contracts.Summaries;

public sealed record RevenueSummary(
    DateOnly From,
    DateOnly To,
    IReadOnlyList<CurrencyTotals> Totals,
    StatusCounts CountsByStatus,
    IReadOnlyList<MonthlyRevenue> Months);
