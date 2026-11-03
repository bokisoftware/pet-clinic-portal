using System.Net;
using System.Text.Json;
using Campaigns.Api.Application.Directory;
using Campaigns.Api.Application.Mail;

namespace Campaigns.Api.Infrastructure.Mail;

public sealed class MailpitMailbox(HttpClient http) : IMailbox
{
    public const int SearchLimit = 200;

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.General) { PropertyNameCaseInsensitive = true };

    public async Task<IReadOnlyList<MailboxSummary>> SearchByRecipientAsync(string address, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(address);
        var query = Uri.EscapeDataString($"to:\"{address.Replace("\"", string.Empty, StringComparison.Ordinal)}\"");
        var result = await GetAsync<SearchBody>(new Uri($"api/v1/search?query={query}&limit={SearchLimit}", UriKind.Relative), cancellationToken);
        return (result?.Messages ?? []).Select(message => new MailboxSummary(
            message.ID,
            Display(message.From),
            Addresses(message.To),
            message.Subject ?? string.Empty,
            MailpitSnippet.WithoutHeading(message.Snippet ?? string.Empty, message.From?.Name ?? string.Empty, message.Subject ?? string.Empty),
            message.Created,
            message.Read)).ToList();
    }

    public async Task<MailboxMessage?> FindAsync(string id, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(id);
        var message = await GetAsync<MessageBody>(new Uri($"api/v1/message/{Uri.EscapeDataString(id)}", UriKind.Relative), cancellationToken);
        return message is null
            ? null
            : new MailboxMessage(
                message.ID,
                Display(message.From),
                Addresses(message.To),
                message.Subject ?? string.Empty,
                message.Date,
                message.HTML ?? string.Empty,
                message.Text ?? string.Empty);
    }

    public async Task MarkReadAsync(string id, CancellationToken cancellationToken)
    {
        using var content = JsonContent.Create(new { IDs = new[] { id }, Read = true });
        using var response = await SendAsync(() => http.PutAsync(new Uri("api/v1/messages", UriKind.Relative), content, cancellationToken), cancellationToken);
        EnsureSuccess(response);
    }

    private static string Display(AddressBody? address) =>
        address is null ? string.Empty : string.IsNullOrWhiteSpace(address.Name) ? address.Address ?? string.Empty : address.Name;

    private static List<string> Addresses(IReadOnlyList<AddressBody>? addresses) =>
        (addresses ?? []).Select(address => address.Address ?? string.Empty).Where(address => address.Length > 0).ToList();

    private static void EnsureSuccess(HttpResponseMessage response)
    {
        if (!response.IsSuccessStatusCode)
        {
            throw new UpstreamUnavailableException($"Mailpit answered {(int)response.StatusCode} {response.ReasonPhrase}.");
        }
    }

    private static async Task<HttpResponseMessage> SendAsync(Func<Task<HttpResponseMessage>> send, CancellationToken cancellationToken)
    {
        try
        {
            return await send();
        }
        catch (HttpRequestException exception)
        {
            throw new UpstreamUnavailableException("Mailpit is not reachable.", exception);
        }
        catch (TaskCanceledException exception) when (!cancellationToken.IsCancellationRequested)
        {
            throw new UpstreamUnavailableException("Mailpit did not answer in time.", exception);
        }
    }

    private async Task<T?> GetAsync<T>(Uri path, CancellationToken cancellationToken)
        where T : class
    {
        using var response = await SendAsync(() => http.GetAsync(path, cancellationToken), cancellationToken);
        if (response.StatusCode == HttpStatusCode.NotFound)
        {
            return null;
        }

        EnsureSuccess(response);
        try
        {
            return await response.Content.ReadFromJsonAsync<T>(Json, cancellationToken);
        }
        catch (JsonException exception)
        {
            throw new UpstreamUnavailableException("Mailpit answered with an unexpected body.", exception);
        }
    }

    private sealed record AddressBody(string? Name, string? Address);

    private sealed record SearchBody(IReadOnlyList<SummaryBody>? Messages);

    private sealed record SummaryBody(
        string ID,
        AddressBody? From,
        IReadOnlyList<AddressBody>? To,
        string? Subject,
        string? Snippet,
        DateTimeOffset Created,
        bool Read);

    private sealed record MessageBody(
        string ID,
        AddressBody? From,
        IReadOnlyList<AddressBody>? To,
        string? Subject,
        DateTimeOffset Date,
        string? HTML,
        string? Text);
}
