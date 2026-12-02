using Campaigns.Core.Constants;
using Campaigns.Core.Entities;
using Campaigns.Core.Tests.Support;
using PetPortal.Primitives;

namespace Campaigns.Core.Tests;

public sealed class CampaignTests
{
    private static readonly DateTimeOffset Now = TestCampaigns.Now;

    [Fact]
    public void A_new_campaign_is_a_trimmed_draft()
    {
        var content = TestCampaigns.Content() with { Name = "  Spring  ", Body = "One\r\n\r\nTwo" };

        var campaign = Campaign.Create(Guid.NewGuid(), content, Guid.NewGuid(), "demo-session", Now);

        campaign.Status.ShouldBe(CampaignStatus.Draft);
        campaign.Name.ShouldBe("Spring");
        campaign.Body.ShouldBe("One\n\nTwo");
        campaign.DemoSession.ShouldBe("demo-session");
        campaign.IsEditable.ShouldBeTrue();
        campaign.Content().Subject.ShouldBe("Time for a vaccination check");
    }

    [Fact]
    public void Content_rules_report_every_field()
    {
        var bad = new CampaignContent(
            " ",
            new AudienceFilter { Species = ["dog", "dragon"], NoVisitForMonths = 0 },
            false,
            false,
            new string('s', CampaignContent.MaxSubjectLength + 1),
            string.Empty,
            new string('l', CampaignContent.MaxCtaLabelLength + 1),
            "javascript:alert(1)");

        var errors = Should.Throw<DomainValidationException>(() => bad.Validated()).Errors;

        errors.Keys.ShouldBe(
            ["name", "subject", "body", "channels", "ctaLabel", "ctaUrl", "audience.species", "audience.noVisitForMonths"],
            ignoreOrder: true);
    }

    [Theory]
    [InlineData("Book", null, "ctaUrl")]
    [InlineData(null, "/portal/x", "ctaLabel")]
    public void A_call_to_action_needs_both_parts(string? label, string? url, string field)
    {
        Should.Throw<DomainValidationException>(() => TestCampaigns.Content(label, url).Validated()).Errors.Keys.ShouldBe([field]);
    }

    [Theory]
    [InlineData("/portal/north-paws/pets", true)]
    [InlineData("https://example.org/a?b=c", true)]
    [InlineData("http://example.org", false)]
    [InlineData("//evil.example", false)]
    [InlineData("/a b", false)]
    [InlineData("/a\\b", false)]
    [InlineData("ftp://example.org", false)]
    [InlineData("relative/path", false)]
    public void Links_are_https_or_app_paths(string link, bool allowed)
    {
        CampaignContent.IsAllowedLink(link).ShouldBe(allowed);
    }

    [Fact]
    public void Species_are_normalized_and_an_empty_list_means_any()
    {
        new AudienceFilter { Species = ["cat", "dog", "cat"] }.Normalized().Species.ShouldBe(["dog", "cat"]);
        new AudienceFilter { Species = [] }.Normalized().Species.ShouldBeNull();
        new AudienceFilter { VaccinationDue = true }.SameAs(new AudienceFilter { VaccinationDue = true }).ShouldBeTrue();
        new AudienceFilter { VaccinationDue = true }.SameAs(new AudienceFilter { VaccinationDue = false }).ShouldBeFalse();
        AudienceFilter.Everyone.SameAs(null).ShouldBeFalse();
    }

    [Fact]
    public void Drafts_are_edited_scheduled_sent_and_finished()
    {
        var campaign = TestCampaigns.Draft();

        campaign.Edit(TestCampaigns.Content() with { Name = "Edited" }, Now.AddMinutes(1));
        campaign.Schedule(Now.AddHours(2), Now.AddMinutes(2));
        campaign.Status.ShouldBe(CampaignStatus.Scheduled);
        campaign.ScheduledAt.ShouldBe(Now.AddHours(2));
        campaign.StartSending(Now.AddHours(2));
        campaign.RecordClinicName("  North Paws  ");
        campaign.RecordClinicName(" ");
        campaign.MarkSent(Now.AddHours(3));

        campaign.Name.ShouldBe("Edited");
        campaign.ClinicName.ShouldBe("North Paws");
        campaign.Status.ShouldBe(CampaignStatus.Sent);
        campaign.SentAt.ShouldBe(Now.AddHours(3));
        Should.Throw<DomainRuleException>(() => campaign.Edit(TestCampaigns.Content(), Now));
        Should.Throw<DomainRuleException>(() => campaign.Cancel(Now));
        Should.Throw<DomainRuleException>(() => campaign.StartSending(Now));
        Should.Throw<DomainRuleException>(() => campaign.MarkSent(Now));
    }

    [Fact]
    public void Scheduling_needs_a_future_time_within_the_window()
    {
        var campaign = TestCampaigns.Draft();

        Should.Throw<DomainValidationException>(() => campaign.Schedule(Now, Now)).Errors.Keys.ShouldBe(["scheduledAt"]);
        Should.Throw<DomainValidationException>(() => campaign.Schedule(Now + Campaign.MaxScheduleAhead + TimeSpan.FromMinutes(1), Now));
        campaign.Cancel(Now);
        campaign.Status.ShouldBe(CampaignStatus.Cancelled);
        campaign.ScheduledAt.ShouldBeNull();
    }

    [Fact]
    public void Long_clinic_names_and_demo_sessions_are_bounded()
    {
        var campaign = Campaign.Create(Guid.NewGuid(), TestCampaigns.Content(), Guid.NewGuid(), new string('d', Campaign.MaxDemoSessionLength + 1), Now);

        campaign.RecordClinicName(new string('c', Campaign.MaxClinicNameLength + 5));

        campaign.DemoSession.ShouldBeNull();
        campaign.ClinicName!.Length.ShouldBe(Campaign.MaxClinicNameLength);
    }

    [Fact]
    public void Deliveries_get_unique_url_safe_tokens_and_bounded_fields()
    {
        var delivery = Delivery.Create(Guid.NewGuid(), Guid.NewGuid(), "  sam@example.test ", "Sam", DeliveryChannel.Email);
        var other = Delivery.Create(Guid.NewGuid(), Guid.NewGuid(), " ", "Sam", DeliveryChannel.InApp, isTest: true);

        delivery.Token.Length.ShouldBe(Delivery.TokenLength);
        delivery.Token.ShouldNotBe(other.Token);
        delivery.Token.ShouldMatch("^[A-Za-z0-9_-]+$");
        delivery.Email.ShouldBe("sam@example.test");
        other.Email.ShouldBeNull();
        other.IsTest.ShouldBeTrue();

        delivery.MarkFailed(new string('e', Delivery.MaxErrorLength + 1), Now);
        delivery.Status.ShouldBe(DeliveryStatus.Failed);
        delivery.Error!.Length.ShouldBe(Delivery.MaxErrorLength);
        delivery.MarkSent(Now);
        delivery.Error.ShouldBeNull();
    }

    [Fact]
    public void Delivery_events_trim_links_and_user_agents()
    {
        var item = DeliveryEvent.Create(Guid.NewGuid(), DeliveryEventKind.Clicked, Now, " https://example.org ", new string('u', DeliveryEvent.MaxUserAgentLength + 1));
        var empty = DeliveryEvent.Create(Guid.NewGuid(), DeliveryEventKind.Opened, Now, " ", null);

        item.Link.ShouldBe("https://example.org");
        item.UserAgent!.Length.ShouldBe(DeliveryEvent.MaxUserAgentLength);
        empty.Link.ShouldBeNull();
        empty.UserAgent.ShouldBeNull();
    }

    [Fact]
    public void Names_round_trip()
    {
        foreach (var status in Enum.GetValues<CampaignStatus>())
        {
            DomainNames.ParseCampaignStatus(status.ToName()).ShouldBe(status);
            DomainNames.TryParseCampaignStatus(status.ToName(), out var parsed).ShouldBeTrue();
            parsed.ShouldBe(status);
        }

        foreach (var channel in Enum.GetValues<DeliveryChannel>())
        {
            DomainNames.ParseChannel(channel.ToName()).ShouldBe(channel);
        }

        foreach (var status in Enum.GetValues<DeliveryStatus>())
        {
            DomainNames.ParseDeliveryStatus(status.ToName()).ShouldBe(status);
        }

        foreach (var kind in Enum.GetValues<DeliveryEventKind>())
        {
            DomainNames.ParseEventKind(kind.ToName()).ShouldBe(kind);
        }

        DomainNames.TryParseCampaignStatus("lost", out _).ShouldBeFalse();
        DomainNames.TryParseCampaignStatus(null, out _).ShouldBeFalse();
        Should.Throw<ArgumentOutOfRangeException>(() => DomainNames.ParseChannel("fax"));
    }
}
