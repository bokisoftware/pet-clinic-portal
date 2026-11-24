using System.Net;
using System.Text.Json;
using Campaigns.Api.IntegrationTests.Support;

namespace Campaigns.Api.IntegrationTests;

[Collection(CampaignsServiceGroup.Name)]
public sealed class AccessAndRulesTests(CampaignsServiceFixture fixture)
{
    private const string Campaigns = CampaignsClient.Campaigns;

    private readonly CampaignsClient _client = new(fixture.Factory.CreateClient());

    [Fact]
    public async Task Only_admins_and_managers_run_campaigns()
    {
        var clinic = TestClinic.Create(fixture.Directory);
        var other = TestClinic.Create(fixture.Directory);
        var id = (await _client.CreateAsync(clinic.ManagerToken(), CampaignsClient.Draft())).GetProperty("id").GetGuid();
        var admin = TestTokens.Create(Guid.NewGuid(), "admin", null);

        (await _client.StatusOfAsync(HttpMethod.Get, Campaigns, null)).ShouldBe(HttpStatusCode.Unauthorized);
        (await _client.StatusOfAsync(HttpMethod.Get, Campaigns, clinic.VetToken())).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Post, Campaigns, clinic.VetToken(), CampaignsClient.Draft())).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Get, Campaigns, clinic.OwnerToken())).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Get, Campaigns, TestTokens.Create(Guid.NewGuid(), "service", null))).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Get, Campaigns, TestTokens.Create(Guid.NewGuid(), "vet", null))).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Get, $"{Campaigns}/{id}", other.ManagerToken())).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Get, $"{Campaigns}?clinicId={clinic.ClinicId}", other.ManagerToken())).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Post, Campaigns, other.ManagerToken(), CampaignsClient.Draft(clinicId: clinic.ClinicId))).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Get, $"{Campaigns}/{Guid.NewGuid()}", admin)).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Get, $"{Campaigns}?status=lost", admin)).ShouldBe(HttpStatusCode.BadRequest);

        var problem = await _client.JsonAsync(HttpMethod.Post, Campaigns, admin, CampaignsClient.Draft(), HttpStatusCode.BadRequest);
        problem.GetProperty("errors").EnumerateArray().Select(error => error.GetProperty("path").GetString()).ShouldContain("clinicId");
        var adminCreated = await _client.CreateAsync(admin, CampaignsClient.Draft(name: "From the admin", clinicId: other.ClinicId));
        adminCreated.GetProperty("clinicId").GetGuid().ShouldBe(other.ClinicId);
        var all = await _client.JsonAsync(HttpMethod.Get, Campaigns, admin);
        all.GetProperty("items").EnumerateArray().Select(item => item.GetProperty("id").GetGuid()).ShouldContain(id);
        var filtered = await _client.JsonAsync(HttpMethod.Get, $"{Campaigns}?clinicId={other.ClinicId}", admin);
        filtered.GetProperty("items").EnumerateArray().ShouldAllBe(item => item.GetProperty("clinicId").GetGuid() == other.ClinicId);
        (await _client.JsonAsync(HttpMethod.Get, $"{Campaigns}/{id}", admin)).GetProperty("id").GetGuid().ShouldBe(id);
    }

    [Fact]
    public async Task A_demo_admin_works_in_the_clinic_of_its_token_only()
    {
        const string Preview = "/api/campaigns/v1/audience-preview";
        var clinic = TestClinic.Create(fixture.Directory, owners: 1);
        var other = TestClinic.Create(fixture.Directory);
        var demoAdmin = TestTokens.Create(clinic.Manager.UserId, "admin", clinic.ClinicId, Guid.NewGuid().ToString());
        var foreign = (await _client.CreateAsync(other.ManagerToken(), CampaignsClient.Draft())).GetProperty("id").GetGuid();

        var created = await _client.CreateAsync(demoAdmin, CampaignsClient.Draft(name: "Demo admin", channels: new { inApp = true, email = false }));
        created.GetProperty("clinicId").GetGuid().ShouldBe(clinic.ClinicId);
        var id = created.GetProperty("id").GetGuid();
        var listed = await _client.JsonAsync(HttpMethod.Get, Campaigns, demoAdmin);
        listed.GetProperty("items").EnumerateArray().ShouldAllBe(item => item.GetProperty("clinicId").GetGuid() == clinic.ClinicId);
        listed.GetProperty("items").EnumerateArray().Select(item => item.GetProperty("id").GetGuid()).ShouldContain(id);
        (await _client.JsonAsync(HttpMethod.Get, Preview, demoAdmin)).GetProperty("count").GetInt32().ShouldBe(1);
        await _client.JsonAsync(HttpMethod.Post, $"{Campaigns}/{id}/send", demoAdmin);

        (await _client.StatusOfAsync(HttpMethod.Get, $"{Campaigns}?clinicId={other.ClinicId}", demoAdmin)).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Post, Campaigns, demoAdmin, CampaignsClient.Draft(clinicId: other.ClinicId))).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Get, $"{Preview}?clinicId={other.ClinicId}", demoAdmin)).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Get, $"{Campaigns}/{foreign}", demoAdmin)).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Patch, $"{Campaigns}/{foreign}", demoAdmin, new { name = "Taken" })).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Post, $"{Campaigns}/{foreign}/send", demoAdmin)).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Get, $"{Campaigns}/{foreign}/stats", demoAdmin)).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Delete, $"{Campaigns}/{foreign}", demoAdmin)).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Get, Campaigns, TestTokens.Create(Guid.NewGuid(), "admin", null, "session-1"))).ShouldBe(HttpStatusCode.Forbidden);
        var realAdmin = TestTokens.Create(Guid.NewGuid(), "admin", clinic.ClinicId);
        (await _client.JsonAsync(HttpMethod.Get, $"{Campaigns}/{foreign}", realAdmin)).GetProperty("id").GetGuid().ShouldBe(foreign);
    }

    [Fact]
    public async Task An_audience_is_counted_before_the_campaign_is_saved()
    {
        const string Preview = "/api/campaigns/v1/audience-preview";
        var clinic = TestClinic.Create(fixture.Directory, owners: 3);
        var other = TestClinic.Create(fixture.Directory);
        var admin = TestTokens.Create(Guid.NewGuid(), "admin", null);
        const string Audience = "species=cat&species=dog&noVisitForMonths=12";

        var own = await _client.JsonAsync(HttpMethod.Get, $"{Preview}?{Audience}", clinic.ManagerToken());
        own.GetProperty("count").GetInt32().ShouldBe(3);
        own.GetProperty("sample").GetArrayLength().ShouldBe(3);
        own.GetProperty("sample")[0].GetProperty("email").GetString().ShouldBe(clinic.Owners[0].Email);
        fixture.Directory.AudienceRequests.ShouldContain(request =>
            request.ClinicId == clinic.ClinicId
            && request.Filter.NoVisitForMonths == 12
            && request.Filter.Species!.SequenceEqual(new[] { "dog", "cat" }));
        (await _client.JsonAsync(HttpMethod.Get, $"{Preview}?clinicId={clinic.ClinicId}", clinic.ManagerToken())).GetProperty("count").GetInt32().ShouldBe(3);
        (await _client.JsonAsync(HttpMethod.Get, $"{Preview}?clinicId={other.ClinicId}", admin)).GetProperty("count").GetInt32().ShouldBe(2);

        (await _client.StatusOfAsync(HttpMethod.Get, $"{Preview}?{Audience}", null)).ShouldBe(HttpStatusCode.Unauthorized);
        (await _client.StatusOfAsync(HttpMethod.Get, $"{Preview}?{Audience}", clinic.OwnerToken())).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Get, $"{Preview}?{Audience}", clinic.VetToken())).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Get, $"{Preview}?clinicId={clinic.ClinicId}&{Audience}", other.ManagerToken())).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Get, $"{Preview}?clinicId={Guid.NewGuid()}&{Audience}", admin)).ShouldBe(HttpStatusCode.NotFound);
        var noClinic = await _client.JsonAsync(HttpMethod.Get, $"{Preview}?{Audience}", admin, null, HttpStatusCode.BadRequest);
        noClinic.GetProperty("errors").EnumerateArray().Select(error => error.GetProperty("path").GetString()).ShouldContain("clinicId");
        var invalid = await _client.JsonAsync(
            HttpMethod.Get,
            $"{Preview}?species=dragon&noVisitForMonths=0",
            clinic.ManagerToken(),
            null,
            HttpStatusCode.BadRequest);
        invalid.GetProperty("errors").EnumerateArray().Select(error => error.GetProperty("path").GetString()).Distinct().ShouldBe(["audience.species", "audience.noVisitForMonths"], ignoreOrder: true);
    }

    [Fact]
    public async Task Drafts_are_validated_edited_and_cancelled()
    {
        var clinic = TestClinic.Create(fixture.Directory);
        var manager = clinic.ManagerToken();

        var invalid = await _client.JsonAsync(
            HttpMethod.Post,
            Campaigns,
            manager,
            new { name = "", channels = new { inApp = false, email = false }, ctaLabel = "Go", ctaUrl = "http://plain.example", audience = new { species = new[] { "dragon" } } },
            HttpStatusCode.BadRequest);
        invalid.GetProperty("errors").EnumerateArray().Select(error => error.GetProperty("path").GetString()).Distinct()
            .ShouldBe(["name", "subject", "body", "channels", "ctaUrl", "audience.species"], ignoreOrder: true);

        var id = (await _client.CreateAsync(manager, CampaignsClient.Draft())).GetProperty("id").GetGuid();
        var edited = await _client.JsonAsync(
            HttpMethod.Patch,
            $"{Campaigns}/{id}",
            manager,
            new { name = "Renamed", audience = new { species = new[] { "cat" }, noVisitForMonths = 12 }, channels = new { email = false }, ctaLabel = "", ctaUrl = "" });
        edited.GetProperty("name").GetString().ShouldBe("Renamed");
        edited.GetProperty("audience").GetProperty("species").EnumerateArray().Select(value => value.GetString()).ShouldBe(["cat"]);
        edited.GetProperty("audience").TryGetProperty("vaccinationDue", out var due).ShouldBeTrue();
        due.ValueKind.ShouldBe(JsonValueKind.Null);
        edited.GetProperty("channels").GetProperty("email").GetBoolean().ShouldBeFalse();
        edited.GetProperty("channels").GetProperty("inApp").GetBoolean().ShouldBeTrue();
        edited.GetProperty("ctaUrl").ValueKind.ShouldBe(JsonValueKind.Null);
        (await _client.StatusOfAsync(HttpMethod.Patch, $"{Campaigns}/{id}", manager, new { subject = new string('s', 201) })).ShouldBe(HttpStatusCode.BadRequest);

        var cancelled = await _client.JsonAsync(HttpMethod.Delete, $"{Campaigns}/{id}", manager);
        cancelled.GetProperty("status").GetString().ShouldBe("cancelled");
        (await _client.StatusOfAsync(HttpMethod.Delete, $"{Campaigns}/{id}", manager)).ShouldBe(HttpStatusCode.Conflict);
        (await _client.StatusOfAsync(HttpMethod.Patch, $"{Campaigns}/{id}", manager, new { name = "Again" })).ShouldBe(HttpStatusCode.Conflict);
        (await _client.StatusOfAsync(HttpMethod.Post, $"{Campaigns}/{id}/send", manager)).ShouldBe(HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task Sending_needs_an_audience_a_future_schedule_and_happens_once()
    {
        var empty = TestClinic.Create(fixture.Directory, owners: 0);
        var manager = empty.ManagerToken();
        var nobody = (await _client.CreateAsync(manager, CampaignsClient.Draft())).GetProperty("id").GetGuid();
        var problem = await _client.JsonAsync(HttpMethod.Post, $"{Campaigns}/{nobody}/send", manager, null, HttpStatusCode.UnprocessableEntity);
        problem.GetProperty("detail").GetString().ShouldBe("No owner matches this audience.");
        problem.GetProperty("code").GetString().ShouldBe("UNPROCESSABLE");

        var clinic = TestClinic.Create(fixture.Directory, owners: 1);
        var id = (await _client.CreateAsync(clinic.ManagerToken(), CampaignsClient.Draft())).GetProperty("id").GetGuid();
        (await _client.StatusOfAsync(HttpMethod.Post, $"{Campaigns}/{id}/send", clinic.ManagerToken(), new { scheduledAt = DateTimeOffset.UtcNow.AddMinutes(-5) }))
            .ShouldBe(HttpStatusCode.BadRequest);
        await _client.JsonAsync(HttpMethod.Post, $"{Campaigns}/{id}/send", clinic.ManagerToken());
        (await _client.StatusOfAsync(HttpMethod.Post, $"{Campaigns}/{id}/send", clinic.ManagerToken())).ShouldBe(HttpStatusCode.Conflict);
        await _client.WaitForStatusAsync(id, clinic.ManagerToken(), "sent");
        (await _client.StatusOfAsync(HttpMethod.Patch, $"{Campaigns}/{id}", clinic.ManagerToken(), new { name = "Late" })).ShouldBe(HttpStatusCode.Conflict);

        var admin = TestTokens.Create(Guid.NewGuid(), "admin", null);
        var orphan = (await _client.CreateAsync(admin, CampaignsClient.Draft(clinicId: Guid.NewGuid()))).GetProperty("id").GetGuid();
        (await _client.StatusOfAsync(HttpMethod.Get, $"{Campaigns}/{orphan}/audience-preview", admin)).ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task A_demo_session_sends_at_most_five_campaigns()
    {
        var clinic = TestClinic.Create(fixture.Directory, owners: 1);
        var session = Guid.NewGuid().ToString();
        var demo = clinic.ManagerToken(session);
        var ids = new List<Guid>();
        for (var index = 0; index < 6; index++)
        {
            ids.Add((await _client.CreateAsync(demo, CampaignsClient.Draft(name: $"Demo {index}", channels: new { inApp = true, email = false }))).GetProperty("id").GetGuid());
        }

        for (var index = 0; index < 5; index++)
        {
            await _client.JsonAsync(HttpMethod.Post, $"{Campaigns}/{ids[index]}/send", demo, index == 0 ? new { scheduledAt = DateTimeOffset.UtcNow.AddHours(1) } : null);
        }

        var limited = await _client.JsonAsync(HttpMethod.Post, $"{Campaigns}/{ids[5]}/send", demo, null, HttpStatusCode.TooManyRequests);
        limited.GetProperty("detail").GetString()!.ShouldContain("5 campaigns");
        await _client.JsonAsync(HttpMethod.Post, $"{Campaigns}/{ids[5]}/send", clinic.ManagerToken(Guid.NewGuid().ToString()));
    }
}
