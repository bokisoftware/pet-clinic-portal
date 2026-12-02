namespace Billing.Core.Dtos;

public sealed record RevenueSummary(
    DateOnly From,
    DateOnly To,
    IReadOnlyList<CurrencyTotals> Totals,
    StatusCounts CountsByStatus,
    IReadOnlyList<MonthlyRevenue> Months);

public sealed record CurrencyTotals(string Currency, long IssuedCents, long PaidCents, long OutstandingCents);

public sealed record MonthlyRevenue(string Month, string Currency, long IssuedCents, long PaidCents, int IssuedCount);

public sealed record StatusCounts(int Draft, int Issued, int Paid, int Void);
