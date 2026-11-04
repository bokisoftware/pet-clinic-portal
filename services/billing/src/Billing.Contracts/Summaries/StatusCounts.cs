namespace Billing.Contracts.Summaries;

public sealed record StatusCounts(int Draft, int Issued, int Paid, int Void);
