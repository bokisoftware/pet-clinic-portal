namespace Billing.Contracts.Summaries;

public sealed record CurrencyTotals(string Currency, long IssuedCents, long PaidCents, long OutstandingCents);
