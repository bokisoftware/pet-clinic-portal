namespace Billing.Contracts.Summaries;

public sealed record MonthlyRevenue(string Month, string Currency, long IssuedCents, long PaidCents, int IssuedCount);
