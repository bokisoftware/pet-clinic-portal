using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Campaigns.Api.IntegrationTests.Support;

public sealed partial class MailpitInbox(HttpClient http)
{
    public async Task<IReadOnlyList<JsonElement>> MessagesToAsync(string address)
    {
        var query = Uri.EscapeDataString($"to:\"{address}\"");
        var result = await http.GetFromJsonAsync<JsonElement>($"api/v1/search?query={query}&limit=200");
        return result.GetProperty("messages").EnumerateArray()
            .Where(message => message.GetProperty("To").EnumerateArray()
                .Any(to => string.Equals(to.GetProperty("Address").GetString(), address, StringComparison.OrdinalIgnoreCase)))
            .Select(message => message.Clone())
            .ToList();
    }

    public async Task<JsonElement> WaitForAsync(string address, string subjectContains)
    {
        JsonElement found = default;
        await Eventually.TrueAsync(async () =>
        {
            var match = (await MessagesToAsync(address))
                .FirstOrDefault(message => message.GetProperty("Subject").GetString()!.Contains(subjectContains, StringComparison.Ordinal));
            found = match;
            return match.ValueKind == JsonValueKind.Object;
        });
        return found;
    }

    public async Task<int> CountWithSubjectAsync(string subjectContains)
    {
        var query = Uri.EscapeDataString($"subject:\"{subjectContains}\"");
        var result = await http.GetFromJsonAsync<JsonElement>($"api/v1/search?query={query}&limit=200");
        return result.GetProperty("messages").EnumerateArray()
            .Count(message => message.GetProperty("Subject").GetString()!.Contains(subjectContains, StringComparison.Ordinal));
    }

    public async Task<int> CountAsync(string address, string subjectContains) =>
        (await MessagesToAsync(address)).Count(message => message.GetProperty("Subject").GetString()!.Contains(subjectContains, StringComparison.Ordinal));

    public async Task<JsonElement> MessageAsync(string id) =>
        await http.GetFromJsonAsync<JsonElement>($"api/v1/message/{id}");

    public static string TokenIn(string html) => TrackingToken().Match(html).Groups[1].Value;

    [GeneratedRegex("/api/campaigns/t/o/([A-Za-z0-9_-]+)\\.gif")]
    private static partial Regex TrackingToken();
}
