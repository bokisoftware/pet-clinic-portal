using Campaigns.Api.Application.Campaigns;
using Campaigns.Api.Domain;

namespace Campaigns.UnitTests.Application;

public sealed class StatsCalculatorTests
{
    private static readonly DateTimeOffset SentAt = new(2026, 11, 2, 9, 20, 0, TimeSpan.Zero);

    [Fact]
    public void Counts_rates_links_and_once_per_delivery_opens()
    {
        var sam = Guid.NewGuid();
        var mia = Guid.NewGuid();
        var samEmail = new DeliveryFacts(Guid.NewGuid(), sam, DeliveryChannel.Email, DeliveryStatus.Sent);
        var miaEmail = new DeliveryFacts(Guid.NewGuid(), mia, DeliveryChannel.Email, DeliveryStatus.Failed);
        var samInApp = new DeliveryFacts(Guid.NewGuid(), sam, DeliveryChannel.InApp, DeliveryStatus.Sent);
        var miaInApp = new DeliveryFacts(Guid.NewGuid(), mia, DeliveryChannel.InApp, DeliveryStatus.Sent);
        EventFacts[] events =
        [
            new(samEmail.Id, DeliveryEventKind.Opened, null, SentAt.AddMinutes(5)),
            new(samEmail.Id, DeliveryEventKind.Opened, null, SentAt.AddMinutes(50)),
            new(samEmail.Id, DeliveryEventKind.Clicked, "https://a.example", SentAt.AddMinutes(6)),
            new(samEmail.Id, DeliveryEventKind.Clicked, "https://a.example", SentAt.AddHours(60)),
            new(samInApp.Id, DeliveryEventKind.Opened, null, SentAt.AddHours(1)),
            new(samInApp.Id, DeliveryEventKind.Clicked, "/portal/x", SentAt.AddHours(1)),
            new(miaInApp.Id, DeliveryEventKind.Clicked, "/portal/x", SentAt.AddHours(2)),
            new(samEmail.Id, DeliveryEventKind.Unsubscribed, null, SentAt.AddHours(3)),
            new(Guid.NewGuid(), DeliveryEventKind.Opened, null, SentAt),
        ];

        var stats = CampaignStatsCalculator.Calculate([samEmail, miaEmail, samInApp, miaInApp], events, SentAt, SentAt.AddDays(4));

        stats.Recipients.ShouldBe(2);
        stats.Email.ShouldBe(new EmailStats(1, 1, 1, 1, 1));
        stats.InApp.ShouldBe(new InAppStats(2, 1, 2));
        stats.Rates.ShouldBe(new StatsRates(1, 1, 0.5, 1));
        stats.Links.ShouldBe([new LinkStats("/portal/x", 2, 2), new LinkStats("https://a.example", 2, 1)]);
        var start = new DateTimeOffset(2026, 11, 2, 9, 0, 0, TimeSpan.Zero);
        stats.Timeline[0].ShouldBe(new TimelinePoint(start, 1, 1, 0));
        stats.Timeline[1].ShouldBe(new TimelinePoint(start.AddHours(1), 0, 1, 1));
        stats.Timeline.Count(point => point.At < start.AddHours(48)).ShouldBe(48);
        stats.Timeline[48].ShouldBe(new TimelinePoint(start.AddHours(48), 0, 1, 0));
        stats.Timeline[^1].At.ShouldBe(start.AddHours(48).AddDays(2));
    }

    [Fact]
    public void Unsent_campaigns_have_no_timeline_and_zero_rates()
    {
        var stats = CampaignStatsCalculator.Calculate([], [], null, SentAt);

        stats.Timeline.ShouldBeEmpty();
        stats.Rates.ShouldBe(new StatsRates(0, 0, 0, 0));
        CampaignStatsCalculator.Ratio(1, 3).ShouldBe(0.3333);
    }

    [Fact]
    public void Old_campaigns_stop_after_the_daily_window_and_early_events_go_in_the_first_hour()
    {
        var delivery = new DeliveryFacts(Guid.NewGuid(), Guid.NewGuid(), DeliveryChannel.Email, DeliveryStatus.Sent);

        var stats = CampaignStatsCalculator.Calculate(
            [delivery],
            [new EventFacts(delivery.Id, DeliveryEventKind.Opened, null, SentAt.AddMinutes(-30))],
            SentAt,
            SentAt.AddDays(400));

        stats.Timeline.Count.ShouldBe(48 + CampaignStatsCalculator.MaxDailyPoints);
        stats.Timeline[0].Opened.ShouldBe(1);
    }
}
