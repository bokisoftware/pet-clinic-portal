namespace Billing.Api.Application.Scheduling;

public sealed class BillingOptions
{
    public const string SectionName = "Billing";

    public int AutoIssueAfterHours { get; set; } = 24;

    public int AutoIssueGraceMinutes { get; set; } = 10;

    public int? AutoPayIssuedOlderThanDays { get; set; }

    public string? DemoPlanPath { get; set; }

    public int SchedulerIntervalSeconds { get; set; } = 60;

    public int SchedulerBatchSize { get; set; } = 200;
}
