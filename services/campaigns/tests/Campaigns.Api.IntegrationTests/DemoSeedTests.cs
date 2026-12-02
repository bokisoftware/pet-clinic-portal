using System.Text.Json;
using Campaigns.Api.IntegrationTests.Support;
using Campaigns.Core.Entities;
using Campaigns.Core.Models;
using Campaigns.Core.Services;
using Microsoft.Extensions.DependencyInjection;

namespace Campaigns.Api.IntegrationTests;

[Collection(CampaignsServiceGroup.Name)]
public sealed class DemoSeedTests(CampaignsServiceFixture fixture)
{
    private const string Campaigns = CampaignsClient.Campaigns;

    private readonly CampaignsClient _client = new(fixture.Factory.CreateClient(new() { AllowAutoRedirect = false }));

    private static DemoSeedCampaign Campaign(string state, string name, int daysAgo = 0, int daysAhead = 0, DemoSeedEngagement? engagement = null) =>
        new(
            name,
            $"{name} at the clinic",
            "A short note for owners.\n\nSee you soon.",
            "Book a visit",
            "/portal/north-paws/appointments/new",
            AudienceFilter.Everyone,
            InApp: true,
            Email: true,
            state,
            daysAgo,
            daysAhead,
            engagement);

    private async Task<DemoSeedResult> SeedAsync(DemoSeedPlan plan)
    {
        await using var scope = fixture.Factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<DemoSeeder>().SeedAsync(plan, CancellationToken.None);
    }

    [Fact]
    public async Task Seeds_a_sent_a_scheduled_and_a_draft_campaign_once_with_backdated_engagement()
    {
        var clinic = TestClinic.Create(fixture.Directory, owners: 10, name: "Seeded Paws Clinic");
        var sentName = $"Dental month {Guid.NewGuid():N}"[..24];
        var plan = new DemoSeedPlan(
        [
            new DemoSeedClinic(clinic.ClinicId, clinic.Manager.UserId,
            [
                Campaign(DemoSeedCampaign.Sent, sentName, daysAgo: 9, engagement: new DemoSeedEngagement(0.5, 0.2, 0.6, 0.3, 1)),
                Campaign(DemoSeedCampaign.Scheduled, "Vaccinations due", daysAhead: 4),
                Campaign(DemoSeedCampaign.Draft, "We miss you", daysAgo: 2),
            ]),
        ]);

        var first = await SeedAsync(plan);
        first.ShouldBe(new DemoSeedResult(1, 0, 3, 20, 10));
        (await SeedAsync(plan)).ShouldBe(new DemoSeedResult(0, 1, 0, 0, 0));

        var manager = clinic.ManagerToken();
        var listed = (await _client.JsonAsync(HttpMethod.Get, $"{Campaigns}?clinicId={clinic.ClinicId}", manager)).GetProperty("items").EnumerateArray().ToList();
        listed.Select(campaign => campaign.GetProperty("status").GetString()).Order().ShouldBe(["draft", "scheduled", "sent"]);
        var sent = listed.Single(campaign => campaign.GetProperty("status").GetString() == "sent");
        var sentAt = sent.GetProperty("sentAt").GetDateTimeOffset();
        (DateTimeOffset.UtcNow - sentAt).TotalDays.ShouldBeInRange(8, 10);
        sent.GetProperty("clinicName").GetString().ShouldBe(clinic.Name);
        var scheduled = listed.Single(campaign => campaign.GetProperty("status").GetString() == "scheduled");
        (scheduled.GetProperty("scheduledAt").GetDateTimeOffset() - DateTimeOffset.UtcNow).TotalDays.ShouldBeInRange(3, 4.1);

        var stats = await _client.JsonAsync(HttpMethod.Get, $"{Campaigns}/{sent.GetProperty("id").GetGuid()}/stats", manager);
        stats.GetProperty("recipients").GetInt32().ShouldBe(10);
        var email = stats.GetProperty("email");
        email.GetProperty("sent").GetInt32().ShouldBe(10);
        email.GetProperty("opened").GetInt32().ShouldBe(5);
        email.GetProperty("clicked").GetInt32().ShouldBe(2);
        email.GetProperty("unsubscribed").GetInt32().ShouldBe(1);
        var inApp = stats.GetProperty("inApp");
        inApp.GetProperty("sent").GetInt32().ShouldBe(10);
        inApp.GetProperty("read").GetInt32().ShouldBe(6);
        inApp.GetProperty("clicked").GetInt32().ShouldBe(3);
        stats.GetProperty("links").EnumerateArray().Single().GetProperty("url").GetString()
            .ShouldBe("/portal/north-paws/appointments/new");
        stats.GetProperty("timeline").EnumerateArray().ShouldAllBe(point => point.GetProperty("at").GetDateTimeOffset() <= DateTimeOffset.UtcNow);

        foreach (var owner in clinic.Owners)
        {
            (await fixture.Inbox.WaitForAsync(owner.Email, $"{sentName} at the clinic")).ValueKind.ShouldBe(JsonValueKind.Object);
        }
    }

    [Fact]
    public async Task The_command_reads_the_plan_from_its_input()
    {
        var clinic = TestClinic.Create(fixture.Directory, owners: 1, name: "Command Clinic");
        var json = JsonSerializer.Serialize(
            new
            {
                clinics = new[]
                {
                    new
                    {
                        clinicId = clinic.ClinicId,
                        createdBy = clinic.Manager.UserId,
                        campaigns = new[] { new { name = "Draft only", subject = "Hello", body = "Hi.", audience = new { }, inApp = true, email = false, state = "draft", daysAgo = 1 } },
                    },
                },
            });
        using var output = new StringWriter();
        var exit = await DemoSeedCommand.RunAsync(fixture.Factory.Services, new StringReader(json), output, CancellationToken.None);
        exit.ShouldBe(0);
        output.ToString().ShouldContain("Seeded 1 campaigns for 1 clinics");
    }

    [Fact]
    public async Task An_unknown_state_is_refused()
    {
        var clinic = TestClinic.Create(fixture.Directory, owners: 1, name: "Odd Clinic");
        var plan = new DemoSeedPlan([new DemoSeedClinic(clinic.ClinicId, clinic.Manager.UserId, [Campaign("archived", "Old news")])]);
        await Should.ThrowAsync<FormatException>(() => SeedAsync(plan));
    }
}
