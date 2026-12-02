using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Campaigns.Core.Entities;
using Campaigns.Core.Exceptions;
using Campaigns.Core.Interfaces;
using Campaigns.Core.Models;
using PetPortal.Primitives;

namespace Campaigns.Infrastructure.Directory;

public sealed class ApiDirectoryClient(HttpClient http, ServiceTokens tokens) : IPortalDirectory
{
    public const string AudiencePath = "api/v1/internal/campaign-audience";

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull,
    };

    public async Task<AudienceResult> ResolveAudienceAsync(Guid clinicId, AudienceFilter filter, CancellationToken cancellationToken)
    {
        using var request = Request(HttpMethod.Post, new Uri(AudiencePath, UriKind.Relative));
        request.Content = JsonContent.Create(new { clinicId, filter }, options: Json);
        using var response = await SendAsync(request, cancellationToken);
        if (response.StatusCode == HttpStatusCode.NotFound)
        {
            throw new ResourceNotFoundException($"Clinic {clinicId} was not found.");
        }

        var body = await ReadAsync<AudienceBody>(response, cancellationToken);
        return new AudienceResult(
            body.ClinicName ?? string.Empty,
            (body.Recipients ?? []).Select(recipient => new Recipient(recipient.UserId, recipient.OwnerId, recipient.Email, recipient.DisplayName)).ToList());
    }

    public async Task<Contact?> FindContactAsync(Guid userId, CancellationToken cancellationToken)
    {
        using var request = Request(HttpMethod.Get, new Uri($"api/v1/internal/users/{userId}/contact", UriKind.Relative));
        using var response = await SendAsync(request, cancellationToken);
        if (response.StatusCode == HttpStatusCode.NotFound)
        {
            return null;
        }

        var body = await ReadAsync<ContactBody>(response, cancellationToken);
        return new Contact(body.UserId, body.Email, body.DisplayName, body.Role, body.ClinicId, body.ClinicName, body.IsManager, body.IsActive ?? true);
    }

    private static async Task<T> ReadAsync<T>(HttpResponseMessage response, CancellationToken cancellationToken)
        where T : class
    {
        if (!response.IsSuccessStatusCode)
        {
            throw new UpstreamUnavailableException($"The api answered {(int)response.StatusCode} {response.ReasonPhrase}.");
        }

        try
        {
            return await response.Content.ReadFromJsonAsync<T>(Json, cancellationToken)
                ?? throw new UpstreamUnavailableException("The api answered with an empty body.");
        }
        catch (JsonException exception)
        {
            throw new UpstreamUnavailableException("The api answered with an unexpected body.", exception);
        }
    }

    private HttpRequestMessage Request(HttpMethod method, Uri path)
    {
        var request = new HttpRequestMessage(method, path);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", tokens.Current());
        return request;
    }

    private async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        try
        {
            return await http.SendAsync(request, cancellationToken);
        }
        catch (HttpRequestException exception)
        {
            throw new UpstreamUnavailableException("The api is not reachable.", exception);
        }
        catch (TaskCanceledException exception) when (!cancellationToken.IsCancellationRequested)
        {
            throw new UpstreamUnavailableException("The api did not answer in time.", exception);
        }
    }

    private sealed record AudienceBody(string? ClinicName, IReadOnlyList<RecipientBody>? Recipients);

    private sealed record RecipientBody(Guid UserId, Guid OwnerId, string Email, string DisplayName);

    private sealed record ContactBody(
        Guid UserId,
        string? Email,
        string DisplayName,
        string Role,
        Guid? ClinicId,
        string? ClinicName,
        bool IsManager,
        bool? IsActive);
}
