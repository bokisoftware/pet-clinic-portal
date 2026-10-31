namespace Billing.Api.Application.Outbox;

public static class AnnouncementTime
{
    public static readonly TimeSpan FreshnessWindow = TimeSpan.FromDays(7);

    public static DateTimeOffset For(DateTimeOffset occurredAt, DateTimeOffset now) =>
        occurredAt >= now - FreshnessWindow ? now : occurredAt;
}
