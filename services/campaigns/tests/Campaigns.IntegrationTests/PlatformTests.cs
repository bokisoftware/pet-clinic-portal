using System.Net;
using System.Net.Http.Json;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Campaigns.Api.Infrastructure.Persistence;
using Campaigns.IntegrationTests.Support;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Campaigns.IntegrationTests;

[Collection(CampaignsServiceGroup.Name)]
public sealed class PlatformTests(CampaignsServiceFixture fixture)
{
    private static readonly JsonSerializerOptions Indented = new()
    {
        WriteIndented = true,
        IndentSize = 4,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    private readonly CampaignsClient _client = new(fixture.Factory.CreateClient());

    [Theory]
    [InlineData("/health")]
    [InlineData("/api/campaigns/health")]
    public async Task Health_reports_database_and_kafka_without_auth(string path)
    {
        using var response = await _client.SendAsync(HttpMethod.Get, path, null);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var report = await response.Content.ReadFromJsonAsync<JsonElement>();
        report.GetProperty("checks").GetProperty("database").GetProperty("status").GetString().ShouldBe("Healthy");
        report.GetProperty("checks").GetProperty("kafka").GetProperty("status").GetString().ShouldBe("Healthy");
    }

    [Fact]
    public async Task Checked_in_migrations_match_the_model_and_are_applied()
    {
        await using var scope = fixture.Factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<CampaignsDbContext>();

        db.Database.HasPendingModelChanges().ShouldBeFalse();
        (await db.Database.GetPendingMigrationsAsync()).ShouldBeEmpty();
        Should.Throw<NotSupportedException>(() => db.SaveChanges());
    }

    [Fact]
    public async Task Tokens_from_another_secret_are_refused_and_unknown_pixels_still_answer()
    {
        var click = $"/api/campaigns/v1/deliveries/{Guid.NewGuid()}/click";
        (await _client.StatusOfAsync(HttpMethod.Post, click, TestTokens.Create(Guid.NewGuid(), "owner", Guid.NewGuid(), secret: "a-different-secret-of-enough-length"), new { link = "/x" }))
            .ShouldBe(HttpStatusCode.Unauthorized);
        (await _client.StatusOfAsync(HttpMethod.Post, click, TestTokens.Create(Guid.NewGuid(), "janitor", null), new { link = "/x" }))
            .ShouldBe(HttpStatusCode.Forbidden);
        using var pixel = await _client.SendAsync(HttpMethod.Get, $"/api/campaigns/t/o/{new string('x', 80)}.gif", null);
        pixel.StatusCode.ShouldBe(HttpStatusCode.OK);
        (await pixel.Content.ReadAsByteArrayAsync()).Length.ShouldBeGreaterThan(0);
    }

    [Fact]
    public async Task OpenApi_document_matches_the_checked_in_snapshot()
    {
        using var response = await _client.SendAsync(HttpMethod.Get, "/api/campaigns/openapi.json", null);
        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var document = JsonNode.Parse(await response.Content.ReadAsStringAsync())!.AsObject();
        document.Remove("servers");
        var paths = document["paths"]!.AsObject();
        paths.ContainsKey("/api/campaigns/v1/campaigns").ShouldBeTrue();
        paths.ContainsKey("/api/campaigns/v1/campaigns/{id}/stats").ShouldBeTrue();
        paths.Select(path => path.Key).ShouldNotContain(path => path.Contains("mailbox", StringComparison.Ordinal));
        paths.ContainsKey("/api/campaigns/v1/deliveries/{id}/click").ShouldBeTrue();
        paths.Select(path => path.Key).ShouldNotContain(path => path.Contains("/t/", StringComparison.Ordinal));
        var actual = document.ToJsonString(Indented) + "\n";

        var snapshot = Path.Combine(ServiceRoot(), "openapi.json");
        if (Environment.GetEnvironmentVariable("UPDATE_OPENAPI") == "1" || !File.Exists(snapshot))
        {
            await File.WriteAllTextAsync(snapshot, actual);
        }

        (await File.ReadAllTextAsync(snapshot)).ShouldBe(actual, "services/campaigns/openapi.json is stale; run UPDATE_OPENAPI=1 dotnet test --filter OpenApi");
    }

    private static string ServiceRoot()
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory is not null; directory = directory.Parent)
        {
            if (File.Exists(Path.Combine(directory.FullName, "Campaigns.sln")))
            {
                return directory.FullName;
            }
        }

        throw new DirectoryNotFoundException("Campaigns.sln was not found.");
    }
}
