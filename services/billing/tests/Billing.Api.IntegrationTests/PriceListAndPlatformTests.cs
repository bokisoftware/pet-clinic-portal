using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using Billing.Api.IntegrationTests.Support;
using Billing.Contracts.PriceLists;
using Billing.Domain.PriceLists;
using Billing.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Billing.Api.IntegrationTests;

[Collection(BillingServiceGroup.Name)]
public sealed class PriceListAndPlatformTests(BillingServiceFixture fixture)
{
    private readonly BillingClient _client = new(fixture.Factory.CreateClient());

    [Fact]
    public async Task Vet_reads_defaults_and_replaces_the_price_list()
    {
        var clinic = TestClinic.Create();
        var vet = TestTokens.Vet(clinic);

        var defaults = await _client.GetAsync<PriceListResponse>("/api/billing/price-list", vet);
        defaults.ClinicName.ShouldBeNull();
        defaults.Currency.ShouldBe("EUR");
        defaults.ClinicTimezone.ShouldBeNull();
        defaults.Items.Select(item => item.Code).ShouldBe(DefaultPriceList.CreateItems().Select(item => item.Code));

        using var saved = await _client.SendAsync(HttpMethod.Put, "/api/billing/price-list", vet, new
        {
            items = new[] { new { code = "CONSULT", name = "Exam", unitPriceCents = 5000 }, new { code = "XRAY", name = "X-ray", unitPriceCents = 0 } },
        });
        saved.StatusCode.ShouldBe(HttpStatusCode.OK);

        var admin = TestTokens.Admin();
        var reread = await _client.GetAsync<PriceListResponse>($"/api/billing/price-list?clinicId={clinic.ClinicId}", admin);
        reread.Items.Select(item => (item.Code, item.UnitPriceCents)).ShouldBe([("CONSULT", 5000L), ("XRAY", 0L)]);
    }

    [Fact]
    public async Task Price_list_validation_and_access_rules()
    {
        var clinic = TestClinic.Create();

        using var duplicate = await _client.SendAsync(HttpMethod.Put, "/api/billing/price-list", TestTokens.Vet(clinic), new
        {
            items = new[] { new { code = "A", name = "One", unitPriceCents = 1 }, new { code = "A", name = "Two", unitPriceCents = -5 } },
        });
        duplicate.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var problem = await duplicate.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("errors").EnumerateArray().Select(error => error.GetProperty("path").GetString()).ShouldContain("items.code");

        (await _client.StatusOfAsync(HttpMethod.Put, "/api/billing/price-list", TestTokens.Vet(clinic), new { })).ShouldBe(HttpStatusCode.BadRequest);
        (await _client.StatusOfAsync(HttpMethod.Get, "/api/billing/price-list", TestTokens.Owner(clinic))).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Put, "/api/billing/price-list", TestTokens.Associate(clinic), new { items = Array.Empty<object>() })).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Get, "/api/billing/price-list", TestTokens.Associate(clinic))).ShouldBe(HttpStatusCode.OK);
        (await _client.StatusOfAsync(HttpMethod.Put, "/api/billing/price-list", TestTokens.Admin(), new { items = Array.Empty<object>() })).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Get, "/api/billing/price-list", TestTokens.Admin())).ShouldBe(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Requests_need_a_valid_token()
    {
        (await _client.StatusOfAsync(HttpMethod.Get, "/api/billing/invoices", null)).ShouldBe(HttpStatusCode.Unauthorized);
        (await _client.StatusOfAsync(HttpMethod.Get, "/api/billing/invoices", TestTokens.Create(Guid.NewGuid(), "vet", Guid.NewGuid(), "a-different-secret-of-enough-length")))
            .ShouldBe(HttpStatusCode.Unauthorized);
        (await _client.StatusOfAsync(HttpMethod.Get, "/api/billing/invoices", TestTokens.Create(Guid.NewGuid(), "janitor", null))).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Get, "/api/billing/invoices?status=lost", TestTokens.Admin())).ShouldBe(HttpStatusCode.BadRequest);
        (await _client.StatusOfAsync(HttpMethod.Get, $"/api/billing/invoices/{Guid.NewGuid()}", TestTokens.Admin())).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Get, "/api/billing/summary", TestTokens.Create(Guid.NewGuid(), "owner", null))).ShouldBe(HttpStatusCode.Forbidden);
    }

    [Theory]
    [InlineData("GET", "/api/billing/invoices?petId=not-a-guid", null)]
    [InlineData("GET", "/api/billing/invoices?page=first", null)]
    [InlineData("GET", "/api/billing/summary?from=yesterday", null)]
    [InlineData("PUT", "/api/billing/price-list", "{\"items\": [")]
    [InlineData("PUT", "/api/billing/price-list", "")]
    public async Task A_request_that_cannot_be_read_is_a_validation_problem(string method, string path, string? body)
    {
        using var request = new HttpRequestMessage(new HttpMethod(method), path);
        request.Headers.Authorization = new("Bearer", TestTokens.Vet(TestClinic.Create()));
        if (body is not null)
        {
            request.Content = new StringContent(body, System.Text.Encoding.UTF8, "application/json");
        }

        using var response = await fixture.Factory.CreateClient().SendAsync(request);

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        response.Content.Headers.ContentType!.MediaType.ShouldBe("application/problem+json");
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("type").GetString().ShouldBe("about:blank");
        problem.GetProperty("title").GetString().ShouldBe("Bad Request");
        problem.GetProperty("status").GetInt32().ShouldBe(400);
        problem.GetProperty("code").GetString().ShouldBe("VALIDATION_ERROR");
        problem.GetProperty("detail").GetString().ShouldNotBeNullOrWhiteSpace();
        problem.TryGetProperty("traceId", out _).ShouldBeFalse();
    }

    [Fact]
    public async Task A_route_id_that_is_not_a_guid_and_an_unknown_method_keep_their_statuses()
    {
        var vet = TestTokens.Vet(TestClinic.Create());

        (await _client.StatusOfAsync(HttpMethod.Get, "/api/billing/invoices/42", vet)).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Delete, "/api/billing/price-list", vet)).ShouldBe(HttpStatusCode.MethodNotAllowed);
    }

    [Fact]
    public async Task Summary_for_admin_covers_every_clinic()
    {
        var summary = await _client.GetAsync<JsonElement>("/api/billing/summary", TestTokens.Admin());

        summary.GetProperty("months").ValueKind.ShouldBe(JsonValueKind.Array);
        summary.GetProperty("countsByStatus").TryGetProperty("draft", out _).ShouldBeTrue();
        (await _client.StatusOfAsync(HttpMethod.Get, "/api/billing/summary?from=2026-10-02&to=2026-10-01", TestTokens.Admin())).ShouldBe(HttpStatusCode.BadRequest);
    }

    [Theory]
    [InlineData("/health")]
    [InlineData("/api/billing/health")]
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
        var db = scope.ServiceProvider.GetRequiredService<BillingDbContext>();

        db.Database.HasPendingModelChanges().ShouldBeFalse();
        (await db.Database.GetPendingMigrationsAsync()).ShouldBeEmpty();
    }

    [Fact]
    public async Task OpenApi_document_lists_the_billing_paths()
    {
        using var response = await _client.SendAsync(HttpMethod.Get, "/api/billing/openapi.json", null);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var document = await response.Content.ReadFromJsonAsync<JsonElement>();
        var paths = document.GetProperty("paths");
        paths.TryGetProperty("/api/billing/invoices", out _).ShouldBeTrue();
        paths.TryGetProperty("/api/billing/invoices/{id}/pay", out _).ShouldBeTrue();
        paths.TryGetProperty("/api/billing/price-list", out _).ShouldBeTrue();
        document.GetProperty("components").GetProperty("securitySchemes").TryGetProperty("bearerAuth", out _).ShouldBeTrue();
    }

    [Fact]
    public async Task OpenApi_document_matches_the_generated_file()
    {
        using var response = await _client.SendAsync(HttpMethod.Get, "/api/billing/openapi.json", null);
        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var document = JsonNode.Parse(await response.Content.ReadAsStringAsync())!.AsObject();
        document.Remove("servers");
        var list = document["paths"]!["/api/billing/invoices"]!["get"]!;
        list["operationId"]!.GetValue<string>().ShouldBe("listInvoices");
        list["parameters"]!.AsArray().Single(parameter => parameter!["name"]!.GetValue<string>() == "status")!["schema"]!["$ref"]!
            .GetValue<string>().ShouldBe("#/components/schemas/InvoiceStatus");

        var generated = JsonNode.Parse(await File.ReadAllTextAsync(Path.Combine(ServiceRoot(), "openapi.json")));
        JsonNode.DeepEquals(document, generated).ShouldBeTrue("services/billing/openapi.json is stale; run dotnet build");
    }

    private static string ServiceRoot()
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory is not null; directory = directory.Parent)
        {
            if (File.Exists(Path.Combine(directory.FullName, "Billing.slnx")))
            {
                return directory.FullName;
            }
        }

        throw new DirectoryNotFoundException("Billing.slnx was not found.");
    }
}
