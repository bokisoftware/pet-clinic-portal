using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Campaigns.Api.IntegrationTests.Support;

public sealed class CampaignsClient(HttpClient http)
{
    public const string Campaigns = "/api/campaigns/v1/campaigns";

    public static readonly JsonSerializerOptions Json = CreateJsonOptions();

    public HttpClient Http => http;

    public async Task<HttpResponseMessage> SendAsync(HttpMethod method, string path, string? token, object? body = null)
    {
        using var request = new HttpRequestMessage(method, path);
        if (token is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        if (body is not null)
        {
            request.Content = JsonContent.Create(body, options: Json);
        }

        return await http.SendAsync(request);
    }

    public async Task<JsonElement> JsonAsync(HttpMethod method, string path, string token, object? body = null, HttpStatusCode expected = HttpStatusCode.OK)
    {
        using var response = await SendAsync(method, path, token, body);
        var text = await response.Content.ReadAsStringAsync();
        response.StatusCode.ShouldBe(expected, text);
        return text.Length == 0 ? default : JsonDocument.Parse(text).RootElement.Clone();
    }

    public async Task<HttpStatusCode> StatusOfAsync(HttpMethod method, string path, string? token, object? body = null)
    {
        using var response = await SendAsync(method, path, token, body);
        return response.StatusCode;
    }

    public Task<JsonElement> CreateAsync(string token, object body) =>
        JsonAsync(HttpMethod.Post, Campaigns, token, body, HttpStatusCode.Created);

    public async Task<JsonElement> WaitForStatusAsync(Guid id, string token, string status)
    {
        JsonElement campaign = default;
        await Eventually.TrueAsync(async () =>
        {
            campaign = await JsonAsync(HttpMethod.Get, $"{Campaigns}/{id}", token);
            return campaign.GetProperty("status").GetString() == status;
        });
        return campaign;
    }

    public static object Draft(
        string name = "Vaccination reminder",
        object? audience = null,
        object? channels = null,
        string? ctaUrl = "/portal/north-paws/appointments/new",
        Guid? clinicId = null) => new
        {
            clinicId,
            name,
            audience = audience ?? new { vaccinationDue = true },
            channels = channels ?? new { inApp = true, email = true },
            subject = "Time for a vaccination check",
            body = "Our records show a vaccination is due.\n\nRead more at https://example.org/vaccines.",
            ctaLabel = ctaUrl is null ? null : "Book a visit",
            ctaUrl,
        };

    private static JsonSerializerOptions CreateJsonOptions()
    {
        var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
        options.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));
        return options;
    }
}
