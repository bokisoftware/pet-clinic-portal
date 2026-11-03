using System.Net;
using System.Text.Json;
using Campaigns.Api.Application.Events;
using Campaigns.IntegrationTests.Support;

namespace Campaigns.IntegrationTests;

[Collection(CampaignsServiceGroup.Name)]
public sealed class CampaignFlowTests(CampaignsServiceFixture fixture)
{
    private const string Campaigns = CampaignsClient.Campaigns;
    private const string Subject = "Time for a vaccination check";

    private readonly CampaignsClient _client = new(fixture.Factory.CreateClient(new() { AllowAutoRedirect = false }));

    [Fact]
    public async Task A_manager_drafts_previews_tests_and_sends_and_owners_open_read_and_click()
    {
        var clinic = TestClinic.Create(fixture.Directory);
        var manager = clinic.ManagerToken();
        var sam = clinic.Owners[0];
        var mia = clinic.Owners[1];

        var created = await _client.CreateAsync(manager, CampaignsClient.Draft());
        var id = created.GetProperty("id").GetGuid();
        created.GetProperty("status").GetString().ShouldBe("draft");
        created.GetProperty("clinicId").GetGuid().ShouldBe(clinic.ClinicId);
        created.GetProperty("audience").GetProperty("vaccinationDue").GetBoolean().ShouldBeTrue();
        created.GetProperty("channels").GetProperty("email").GetBoolean().ShouldBeTrue();

        var preview = await _client.JsonAsync(HttpMethod.Post, $"{Campaigns}/{id}/audience-preview", manager);
        preview.GetProperty("count").GetInt32().ShouldBe(2);
        preview.GetProperty("sample")[0].GetProperty("displayName").GetString().ShouldBe(sam.DisplayName);
        fixture.Directory.AudienceRequests.ShouldContain(request => request.ClinicId == clinic.ClinicId && request.Filter.VaccinationDue == true);

        var test = await _client.JsonAsync(HttpMethod.Post, $"{Campaigns}/{id}/test", manager);
        test.GetProperty("email").GetString().ShouldBe(clinic.Manager.Email);
        test.GetProperty("inApp").GetBoolean().ShouldBeTrue();
        var testMail = await fixture.Inbox.WaitForAsync(clinic.Manager.Email!, "[Test] " + Subject);
        testMail.GetProperty("From").GetProperty("Name").GetString().ShouldBe(clinic.Name);
        await fixture.CampaignsTopic.WaitForAsync(
            EventTypes.CampaignMessage,
            data => data.GetProperty("userId").GetGuid() == clinic.Manager.UserId && data.GetProperty("title").GetString() == "[Test] " + Subject);

        var sending = await _client.JsonAsync(HttpMethod.Post, $"{Campaigns}/{id}/send", manager, new { });
        sending.GetProperty("status").GetString().ShouldBeOneOf("sending", "sent");
        var sent = await _client.WaitForStatusAsync(id, manager, "sent");
        sent.GetProperty("sentAt").ValueKind.ShouldBe(JsonValueKind.String);
        sent.GetProperty("clinicName").GetString().ShouldBe(clinic.Name);

        var samMessage = await fixture.CampaignsTopic.WaitForAsync(
            EventTypes.CampaignMessage,
            data => data.GetProperty("userId").GetGuid() == sam.UserId && data.GetProperty("campaignId").GetGuid() == id);
        samMessage.GetProperty("source").GetString().ShouldBe(EventSources.Campaigns);
        samMessage.GetProperty("data").GetProperty("link").GetString().ShouldBe("/portal/north-paws/appointments/new");
        samMessage.GetProperty("data").GetProperty("title").GetString().ShouldBe(Subject);
        var samInApp = samMessage.GetProperty("data").GetProperty("deliveryId").GetGuid();
        var sentEvent = await fixture.CampaignsTopic.WaitForAsync(EventTypes.CampaignSent, data => data.GetProperty("campaignId").GetGuid() == id);
        sentEvent.GetProperty("data").GetProperty("recipients").GetInt32().ShouldBe(2);

        var mailbox = await _client.JsonAsync(HttpMethod.Get, "/api/campaigns/v1/mailbox", clinic.OwnerToken());
        var item = mailbox.GetProperty("items").EnumerateArray().Single(entry => entry.GetProperty("subject").GetString() == Subject);
        item.GetProperty("from").GetString().ShouldBe(clinic.Name);
        item.GetProperty("snippet").GetString()!.ShouldStartWith("Our records show a vaccination is due.");
        item.GetProperty("read").GetBoolean().ShouldBeFalse();
        var messageId = item.GetProperty("id").GetString()!;
        var opened = await _client.JsonAsync(HttpMethod.Get, $"/api/campaigns/v1/mailbox/{messageId}", clinic.OwnerToken());
        opened.GetProperty("to").GetString().ShouldBe(sam.Email);
        opened.GetProperty("text").GetString()!.ShouldContain("Book a visit: http://portal.test/api/campaigns/t/c/");
        var html = opened.GetProperty("html").GetString()!;
        html.ShouldContain(CampaignsClientExtensions.DemoNotice);
        var token = MailpitInbox.TokenIn(html);
        token.ShouldNotBeNullOrEmpty();
        var reread = await _client.JsonAsync(HttpMethod.Get, "/api/campaigns/v1/mailbox", clinic.OwnerToken());
        reread.GetProperty("items").EnumerateArray().Single(entry => entry.GetProperty("id").GetString() == messageId).GetProperty("read").GetBoolean().ShouldBeTrue();
        (await _client.StatusOfAsync(HttpMethod.Get, $"/api/campaigns/v1/mailbox/{messageId}", clinic.OwnerToken(1))).ShouldBe(HttpStatusCode.NotFound);

        using (var pixel = await _client.SendAsync(HttpMethod.Get, $"/api/campaigns/t/o/{token}.gif", null))
        {
            pixel.StatusCode.ShouldBe(HttpStatusCode.OK);
            pixel.Content.Headers.ContentType!.MediaType.ShouldBe("image/gif");
            pixel.Headers.CacheControl!.NoStore.ShouldBeTrue();
        }

        var cta = "http://portal.test/portal/north-paws/appointments/new";
        using (var click = await _client.SendAsync(HttpMethod.Get, $"/api/campaigns/t/c/{token}?u={Uri.EscapeDataString(cta)}", null))
        {
            click.StatusCode.ShouldBe(HttpStatusCode.Redirect);
            click.Headers.Location.ShouldBe(new Uri(cta));
        }

        using (var bodyLink = await _client.SendAsync(HttpMethod.Get, $"/api/campaigns/t/c/{token}?u={Uri.EscapeDataString("https://example.org/vaccines")}", null))
        {
            bodyLink.Headers.Location.ShouldBe(new Uri("https://example.org/vaccines"));
        }

        using (var evil = await _client.SendAsync(HttpMethod.Get, $"/api/campaigns/t/c/{token}?u={Uri.EscapeDataString("https://evil.example/")}", null))
        {
            evil.StatusCode.ShouldBe(HttpStatusCode.Redirect);
            evil.Headers.Location.ShouldBe(new Uri("http://portal.test/"));
        }

        using (var unknown = await _client.SendAsync(HttpMethod.Get, "/api/campaigns/t/c/unknown-token?u=x", null))
        {
            unknown.Headers.Location.ShouldBe(new Uri("http://portal.test/"));
        }

        await fixture.Events.PublishAsync(
            EventTopics.Notifications,
            EventTypes.NotificationRead,
            Guid.NewGuid().ToString(),
            DateTimeOffset.UtcNow,
            new { notificationId = Guid.NewGuid(), userId = sam.UserId, deliveryId = samInApp, at = DateTimeOffset.UtcNow });
        (await _client.StatusOfAsync(HttpMethod.Post, $"/api/campaigns/v1/deliveries/{samInApp}/click", clinic.OwnerToken(), new { link = "/portal/north-paws/appointments/new" }))
            .ShouldBe(HttpStatusCode.NoContent);
        (await _client.StatusOfAsync(HttpMethod.Post, $"/api/campaigns/v1/deliveries/{samInApp}/click", clinic.OwnerToken(1), new { link = "/x" }))
            .ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Post, $"/api/campaigns/v1/deliveries/{samInApp}/click", clinic.OwnerToken(), new { link = new string('x', 2001) }))
            .ShouldBe(HttpStatusCode.BadRequest);

        JsonElement stats = default;
        await Eventually.TrueAsync(async () =>
        {
            stats = await _client.JsonAsync(HttpMethod.Get, $"{Campaigns}/{id}/stats", manager);
            return stats.GetProperty("inApp").GetProperty("read").GetInt32() == 1;
        });
        stats.GetProperty("recipients").GetInt32().ShouldBe(2);
        PeopleOf(stats).ShouldBe([2, 2, 1, 1]);
        stats.GetProperty("email").GetProperty("sent").GetInt32().ShouldBe(2);
        stats.GetProperty("email").GetProperty("opened").GetInt32().ShouldBe(1);
        stats.GetProperty("email").GetProperty("clicked").GetInt32().ShouldBe(1);
        stats.GetProperty("inApp").GetProperty("sent").GetInt32().ShouldBe(2);
        stats.GetProperty("inApp").GetProperty("clicked").GetInt32().ShouldBe(1);
        stats.GetProperty("rates").GetProperty("emailOpen").GetDouble().ShouldBe(0.5);
        stats.GetProperty("rates").GetProperty("inAppRead").GetDouble().ShouldBe(0.5);
        stats.GetProperty("links").EnumerateArray()
            .Select(link => (link.GetProperty("url").GetString(), link.GetProperty("clicks").GetInt32()))
            .ShouldBe([("/portal/north-paws/appointments/new", 2), ("https://example.org/vaccines", 1)], ignoreOrder: true);
        stats.GetProperty("timeline").GetArrayLength().ShouldBeGreaterThan(0);

        var list = await _client.JsonAsync(HttpMethod.Get, $"{Campaigns}?status=sent", manager);
        var summary = list.GetProperty("items").EnumerateArray().Single(entry => entry.GetProperty("id").GetGuid() == id).GetProperty("summary");
        summary.GetProperty("recipients").GetInt32().ShouldBe(2);
        summary.GetProperty("delivered").GetInt32().ShouldBe(4);
        summary.GetProperty("opened").GetInt32().ShouldBe(2);
        summary.GetProperty("clicked").GetInt32().ShouldBe(2);
        PeopleOf(summary).ShouldBe([2, 2, 1, 1]);
        (await fixture.Inbox.CountAsync(mia.Email, Subject)).ShouldBe(1);
    }

    [Fact]
    public async Task Unsubscribed_owners_still_get_in_app_messages_but_no_campaign_email()
    {
        var clinic = TestClinic.Create(fixture.Directory, owners: 1);
        var manager = clinic.ManagerToken();
        var owner = clinic.Owners[0];
        var first = (await _client.CreateAsync(manager, CampaignsClient.Draft(name: "First"))).GetProperty("id").GetGuid();
        await _client.JsonAsync(HttpMethod.Post, $"{Campaigns}/{first}/send", manager);
        await _client.WaitForStatusAsync(first, manager, "sent");
        var mail = await fixture.Inbox.WaitForAsync(owner.Email, Subject);
        var token = MailpitInbox.TokenIn((await fixture.Inbox.MessageAsync(mail.GetProperty("ID").GetString()!)).GetProperty("HTML").GetString()!);

        using (var page = await _client.SendAsync(HttpMethod.Get, $"/api/campaigns/t/u/{token}", null))
        {
            page.StatusCode.ShouldBe(HttpStatusCode.OK);
            (await page.Content.ReadAsStringAsync()).ShouldContain("<form method=\"post\"");
        }

        using (var done = await _client.SendAsync(HttpMethod.Post, $"/api/campaigns/t/u/{token}", null))
        {
            done.StatusCode.ShouldBe(HttpStatusCode.OK);
            (await done.Content.ReadAsStringAsync()).ShouldContain("You are unsubscribed");
        }

        (await _client.StatusOfAsync(HttpMethod.Post, $"/api/campaigns/t/u/{token}", null)).ShouldBe(HttpStatusCode.OK);
        using (var again = await _client.SendAsync(HttpMethod.Get, $"/api/campaigns/t/u/{token}", null))
        {
            (await again.Content.ReadAsStringAsync()).ShouldContain("You are unsubscribed");
        }

        (await _client.StatusOfAsync(HttpMethod.Get, "/api/campaigns/t/u/not-a-token", null)).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Post, "/api/campaigns/t/u/not-a-token", null)).ShouldBe(HttpStatusCode.NotFound);
        (await _client.JsonAsync(HttpMethod.Get, $"{Campaigns}/{first}/stats", manager)).GetProperty("email").GetProperty("unsubscribed").GetInt32().ShouldBe(1);

        var second = (await _client.CreateAsync(manager, CampaignsClient.Draft(name: "Second"))).GetProperty("id").GetGuid();
        await _client.JsonAsync(HttpMethod.Post, $"{Campaigns}/{second}/send", manager);
        await _client.WaitForStatusAsync(second, manager, "sent");
        var stats = await _client.JsonAsync(HttpMethod.Get, $"{Campaigns}/{second}/stats", manager);
        stats.GetProperty("email").GetProperty("sent").GetInt32().ShouldBe(0);
        stats.GetProperty("inApp").GetProperty("sent").GetInt32().ShouldBe(1);
        (await fixture.Inbox.CountAsync(owner.Email, Subject)).ShouldBe(1);
    }

    [Fact]
    public async Task Scheduled_campaigns_go_out_when_due_and_owners_without_email_fail_alone()
    {
        var clinic = TestClinic.Create(fixture.Directory, owners: 1);
        var noEmail = clinic.AddContact(fixture.Directory, null, "No Email", "owner", isManager: false);
        clinic.Owners.Add(new(noEmail.UserId, Guid.NewGuid(), string.Empty, noEmail.DisplayName));
        clinic.Publish(fixture.Directory);
        var manager = clinic.ManagerToken();
        var id = (await _client.CreateAsync(manager, CampaignsClient.Draft(channels: new { inApp = false, email = true }, ctaUrl: null))).GetProperty("id").GetGuid();

        var scheduled = await _client.JsonAsync(HttpMethod.Post, $"{Campaigns}/{id}/send", manager, new { scheduledAt = DateTimeOffset.UtcNow.AddSeconds(3) });

        scheduled.GetProperty("status").GetString().ShouldBe("scheduled");
        await _client.WaitForStatusAsync(id, manager, "sent");
        var stats = await _client.JsonAsync(HttpMethod.Get, $"{Campaigns}/{id}/stats", manager);
        stats.GetProperty("email").GetProperty("sent").GetInt32().ShouldBe(1);
        stats.GetProperty("email").GetProperty("failed").GetInt32().ShouldBe(1);
        stats.GetProperty("inApp").GetProperty("sent").GetInt32().ShouldBe(0);
        PeopleOf(stats).ShouldBe([2, 1, 0, 0]);
    }

    private static int[] PeopleOf(JsonElement counts)
    {
        var people = counts.GetProperty("people");
        return [.. new[] { "recipients", "delivered", "opened", "clicked" }.Select(name => people.GetProperty(name).GetInt32())];
    }
}

internal static class CampaignsClientExtensions
{
    public const string DemoNotice = "This is a demo; no real email was sent.";
}
