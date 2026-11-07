using System.Net;
using System.Text.Json;

namespace Campaigns.Api.IntegrationTests.Support;

public sealed class CampaignsClient(HttpClient http) : ServiceClient(http)
{
    public const string Campaigns = "/api/campaigns/v1/campaigns";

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
}
