using Campaigns.Application.Campaigns;
using Campaigns.Application.Mail;
using Campaigns.Application.Tests.Support;
using Campaigns.Application.Tracking;
using Campaigns.Domain.Deliveries;
using Campaigns.Domain.Tests.Support;

namespace Campaigns.Application.Tests.Mail;

public sealed class EmailTests
{
    private static readonly CampaignsOptions Options = new() { PublicBaseUrl = "https://portal.example/app", DemoMode = true };

    private static TrackingLinks Links() => new(Microsoft.Extensions.Options.Options.Create(Options));

    [Fact]
    public void Body_paragraphs_are_split_on_blank_lines_and_links_found()
    {
        EmailTemplate.Paragraphs("One\nline two\n\n\n  Three  \r\n\r\n").ShouldBe(["One\nline two", "Three"]);
        EmailTemplate.LinksIn("See https://a.example/x, and https://a.example/x. Also http://b.example/y)").ShouldBe(["https://a.example/x", "http://b.example/y"]);
    }

    [Fact]
    public void Rendering_encodes_text_and_routes_every_link_through_the_tracker()
    {
        var content = new EmailContent(
            "North <Paws>",
            "Hello & welcome",
            "Hi <b>there</b>\nsecond line\n\nVisit https://example.org/a today.",
            "Book",
            "https://portal.example/book",
            new Uri("https://portal.example/pixel.gif"),
            new Uri("https://portal.example/unsubscribe"),
            DemoNotice: true);

        var rendered = EmailTemplate.Render(content, link => "https://track.example/?u=" + Uri.EscapeDataString(link));

        rendered.Html.ShouldStartWith("<!DOCTYPE html><html lang=\"en\">");
        rendered.Html.ShouldContain($"background:{EmailTemplate.PrimaryColor};color:#ffffff;");
        rendered.Html.ShouldContain($"bgcolor=\"{EmailTemplate.PrimaryColor}\"");
        rendered.Html.ShouldNotContain("#2563eb");
        rendered.Html.ShouldContain("North &lt;Paws&gt;");
        rendered.Html.ShouldContain("Hi &lt;b&gt;there&lt;/b&gt;<br>second line");
        rendered.Html.ShouldContain("href=\"https://track.example/?u=https%3A%2F%2Fexample.org%2Fa\"");
        rendered.Html.ShouldContain("href=\"https://track.example/?u=https%3A%2F%2Fportal.example%2Fbook\"");
        rendered.Html.ShouldContain("https://portal.example/pixel.gif");
        rendered.Html.ShouldContain("https://portal.example/unsubscribe");
        rendered.Html.ShouldContain(EmailTemplate.DemoNotice);
        rendered.Text.ShouldContain("Book: https://track.example/?u=https%3A%2F%2Fportal.example%2Fbook");
        rendered.Text.ShouldContain("Visit https://track.example/?u=https%3A%2F%2Fexample.org%2Fa today.");
        rendered.Text.ShouldContain("Unsubscribe from this clinic's campaign emails: https://portal.example/unsubscribe");
    }

    [Fact]
    public void Campaign_mail_tracks_opens_clicks_and_unsubscribes_under_the_public_base()
    {
        var links = Links();
        var campaign = TestCampaigns.Draft();
        campaign.RecordClinicName("North Paws");
        var delivery = Delivery.Create(campaign.Id, Guid.NewGuid(), "sam@example.test", "Susan Davis", DeliveryChannel.Email, isTest: true);

        var email = new CampaignMail(links, Microsoft.Extensions.Options.Options.Create(Options), Microsoft.Extensions.Options.Options.Create(new MailOptions())).Compose(campaign, delivery);

        email.Subject.ShouldBe("[Test] Time for a vaccination check");
        email.FromName.ShouldBe("North Paws");
        email.FromAddress.ShouldBe("no-reply@petportal.local");
        email.ToAddress.ShouldBe("sam@example.test");
        email.Html.ShouldContain($"https://portal.example/app/api/campaigns/t/o/{delivery.Token}.gif");
        email.Html.ShouldContain($"https://portal.example/app/api/campaigns/t/c/{delivery.Token}?u=https%3A%2F%2Fportal.example%2Fapp%2Fportal%2Fnorth-paws%2Fappointments%2Fnew");
        email.UnsubscribeUrl.ShouldBe(new Uri($"https://portal.example/app/api/campaigns/t/u/{delivery.Token}"));
        links.LinksOf(campaign).ShouldBe(["https://portal.example/app/portal/north-paws/appointments/new", "https://example.org/vaccines"]);
        links.Absolute("https://example.org/x").ShouldBe("https://example.org/x");
    }

    [Fact]
    public void Transactional_mail_has_no_pixel_and_no_unsubscribe()
    {
        var mail = new CampaignMail(Links(), Microsoft.Extensions.Options.Options.Create(Options), Microsoft.Extensions.Options.Options.Create(new MailOptions()));

        var email = mail.Transactional(null, "sam@example.test", "Sam", "Invoice NP-1", "Ready.");

        email.FromName.ShouldBe(CampaignMail.FallbackClinicName);
        email.UnsubscribeUrl.ShouldBeNull();
        email.Html.ShouldNotContain("/t/o/");
        email.Html.ShouldNotContain("Unsubscribe");
        email.Html.ShouldContain("href=\"https://portal.example/app/\"");
    }

    [Fact]
    public void The_sender_address_and_fallback_name_come_from_the_mail_settings()
    {
        var settings = new MailOptions { FromAddress = " news@clinic.example ", FromName = " Clinic Mail " };
        var mail = new CampaignMail(Links(), Microsoft.Extensions.Options.Options.Create(Options), Microsoft.Extensions.Options.Options.Create(settings));
        var campaign = TestCampaigns.Draft();
        var delivery = Delivery.Create(campaign.Id, Guid.NewGuid(), "sam@example.test", "Susan Davis", DeliveryChannel.Email, isTest: false);

        var unnamed = mail.Transactional(null, "sam@example.test", "Sam", "Invoice NP-1", "Ready.");
        var named = mail.Transactional("North Paws", "sam@example.test", "Sam", "Invoice NP-1", "Ready.");
        var campaignMail = mail.Compose(campaign, delivery);

        unnamed.FromAddress.ShouldBe("news@clinic.example");
        unnamed.FromName.ShouldBe("Clinic Mail");
        unnamed.Html.ShouldContain(CampaignMail.FallbackClinicName);
        named.FromName.ShouldBe("North Paws");
        campaignMail.FromAddress.ShouldBe("news@clinic.example");
        campaignMail.FromName.ShouldBe("Clinic Mail");
    }

    [Fact]
    public void Transactional_texts_use_the_clinic_time_zone_and_currency()
    {
        var at = new DateTimeOffset(2026, 11, 3, 9, 0, 0, TimeSpan.Zero);

        TransactionalMail.LocalTime(at, "Europe/Berlin").ShouldBe("Tue 3 Nov at 10:00");
        TransactionalMail.LocalTime(at, "Mars/Olympus").ShouldBe("Tue 3 Nov at 09:00");
        TransactionalMail.LocalTime(at, null).ShouldBe("Tue 3 Nov at 09:00");
        TransactionalMail.Amount(6050, "EUR").ShouldBe("€60.50");
        TransactionalMail.Amount(4500, "eur").ShouldBe("€45.00");
        TransactionalMail.Amount(123456, "GBP").ShouldBe("£1,234.56");
        TransactionalMail.Amount(5, "USD").ShouldBe("$0.05");
        TransactionalMail.Amount(-2500, "USD").ShouldBe("-$25.00");
        TransactionalMail.Amount(4500, "CHF").ShouldBe("CHF 45.00");
    }

    [Fact]
    public void The_button_colour_is_the_app_primary_colour()
    {
        var app = Path.Combine(RepositoryPaths.CampaignsRootDirectory, "..", "..", "frontend", "src", "app");
        var colors = File.ReadAllText(Path.Combine(app, "colors.ts"));
        var theme = File.ReadAllText(Path.Combine(app, "theme.ts"));

        colors.ShouldContain($"teal: '{EmailTemplate.PrimaryColor}'");
        theme.ShouldContain("main: colors.teal,");
    }

    [Fact]
    public void Public_base_keeps_a_trailing_slash()
    {
        new CampaignsOptions { PublicBaseUrl = "http://localhost:8080" }.PublicBase.ShouldBe(new Uri("http://localhost:8080/"));
        CampaignsOptions.IsWebUrl("ftp://x").ShouldBeFalse();
        CampaignsOptions.IsWebUrl(null).ShouldBeFalse();
    }
}
