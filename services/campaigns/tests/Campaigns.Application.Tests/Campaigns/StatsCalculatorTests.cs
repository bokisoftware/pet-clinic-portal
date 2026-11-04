using Campaigns.Application.Campaigns;
using Campaigns.Contracts.Campaigns;
using Campaigns.Domain.Deliveries;

namespace Campaigns.Application.Tests.Campaigns;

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
        stats.People.ShouldBe(new PeopleCounts(2, 2, 1, 2));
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
    public void People_are_counted_once_across_both_channels()
    {
        var sam = Guid.NewGuid();
        var email = new DeliveryFacts(Guid.NewGuid(), sam, DeliveryChannel.Email, DeliveryStatus.Sent);
        var inApp = new DeliveryFacts(Guid.NewGuid(), sam, DeliveryChannel.InApp, DeliveryStatus.Sent);
        var pending = new DeliveryFacts(Guid.NewGuid(), Guid.NewGuid(), DeliveryChannel.Email, DeliveryStatus.Pending);
        EventFacts[] events =
        [
            new(email.Id, DeliveryEventKind.Opened, null, SentAt),
            new(email.Id, DeliveryEventKind.Clicked, "https://a.example", SentAt),
            new(inApp.Id, DeliveryEventKind.Opened, null, SentAt),
            new(inApp.Id, DeliveryEventKind.Clicked, "/portal/x", SentAt),
            new(Guid.NewGuid(), DeliveryEventKind.Clicked, "/portal/x", SentAt),
        ];

        var stats = CampaignStatsCalculator.Calculate([email, inApp], events, SentAt, SentAt.AddHours(1));

        stats.People.ShouldBe(new PeopleCounts(1, 1, 1, 1));
        stats.Email.Sent.ShouldBe(1);
        stats.InApp.Sent.ShouldBe(1);
        PeopleCounting.Of([email, inApp, pending], events).ShouldBe(new PeopleCounts(2, 1, 1, 1));
        PeopleCounting.Of([], []).ShouldBe(PeopleCounts.Empty);
    }

    [Fact]
    public void Counts_an_app_link_once_whether_it_was_clicked_as_a_full_address_or_a_path()
    {
        var sam = Guid.NewGuid();
        var email = new DeliveryFacts(Guid.NewGuid(), sam, DeliveryChannel.Email, DeliveryStatus.Sent);
        var inApp = new DeliveryFacts(Guid.NewGuid(), sam, DeliveryChannel.InApp, DeliveryStatus.Sent);
        EventFacts[] events =
        [
            new(email.Id, DeliveryEventKind.Clicked, "http://localhost:5175/portal/demo-13/appointments/new", SentAt),
            new(inApp.Id, DeliveryEventKind.Clicked, "/portal/demo-13/appointments/new", SentAt),
            new(inApp.Id, DeliveryEventKind.Clicked, "https://example.com/news", SentAt),
        ];

        var stats = CampaignStatsCalculator.Calculate([email, inApp], events, SentAt, SentAt.AddHours(1), "http://localhost:5175");

        stats.Links.ShouldBe(
        [
            new LinkStats("/portal/demo-13/appointments/new", 2, 1),
            new LinkStats("https://example.com/news", 1, 1),
        ]);
        CampaignStatsCalculator.SameLink("http://localhost:8080/portal/x", "http://localhost:5175").ShouldBe("http://localhost:8080/portal/x");
        CampaignStatsCalculator.SameLink("http://localhost:5175/portal/x?a=1#b", "http://localhost:5175/").ShouldBe("/portal/x?a=1#b");
        CampaignStatsCalculator.SameLink("/portal/x", null).ShouldBe("/portal/x");
        CampaignStatsCalculator.SameLink("http://localhost:5175/portal/x", "not a url").ShouldBe("http://localhost:5175/portal/x");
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
