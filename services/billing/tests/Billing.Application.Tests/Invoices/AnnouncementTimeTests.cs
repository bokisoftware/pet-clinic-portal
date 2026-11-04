using Billing.Application.Invoices;

namespace Billing.Application.Tests.Invoices;

public sealed class AnnouncementTimeTests
{
    [Fact]
    public void Announcement_time_is_now_for_fresh_facts_and_the_fact_time_for_stale_ones()
    {
        var now = new DateTimeOffset(2026, 10, 31, 12, 0, 0, TimeSpan.Zero);

        AnnouncementTime.For(now.AddDays(-6), now).ShouldBe(now);
        AnnouncementTime.For(now.AddDays(-8), now).ShouldBe(now.AddDays(-8));
    }
}
