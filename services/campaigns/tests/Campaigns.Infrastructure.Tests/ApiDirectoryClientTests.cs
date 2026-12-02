using System.Net;
using System.Text;
using Campaigns.Core.Entities;
using Campaigns.Core.Exceptions;
using Campaigns.Core.Models;
using Campaigns.Infrastructure.Auth;
using Campaigns.Infrastructure.Directory;
using Campaigns.Infrastructure.Tests.Support;
using Microsoft.Extensions.Time.Testing;
using Microsoft.IdentityModel.JsonWebTokens;
using PetPortal.Primitives;

namespace Campaigns.Infrastructure.Tests;

public sealed class ApiDirectoryClientTests
{
    private const string Secret = "unit-test-secret-unit-test-secret";

    private static HttpResponseMessage Json(HttpStatusCode status, string json) =>
        new(status) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

    private static (ApiDirectoryClient Client, StubHandler Handler, HttpClient Http) Create(Func<HttpRequestMessage, HttpResponseMessage> respond)
    {
        var handler = new StubHandler(respond);
        var http = new HttpClient(handler) { BaseAddress = new Uri("http://api.test/") };
        return (new ApiDirectoryClient(http, new ServiceTokens(Secret, new FakeTimeProvider(DateTimeOffset.UtcNow))), handler, http);
    }

    [Fact]
    public async Task Audience_is_posted_with_a_service_token_and_the_filter()
    {
        var clinicId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        var (client, handler, http) = Create(_ => Json(HttpStatusCode.OK, $$"""
            {"clinicName":"North Paws","recipients":[{"userId":"{{userId}}","ownerId":"{{Guid.NewGuid()}}","email":"sam@example.test","displayName":"Sam"}]}
            """));
        using var _ = http;

        var result = await client.ResolveAudienceAsync(clinicId, new AudienceFilter { Species = ["dog"], VaccinationDue = true }, CancellationToken.None);

        result.ClinicName.ShouldBe("North Paws");
        result.Recipients.ShouldHaveSingleItem().UserId.ShouldBe(userId);
        var (request, body) = handler.Requests.ShouldHaveSingleItem();
        request.RequestUri.ShouldBe(new Uri("http://api.test/api/v1/internal/campaign-audience"));
        body.ShouldBe($$$"""{"clinicId":"{{{clinicId}}}","filter":{"species":["dog"],"vaccinationDue":true}}""");
        var token = new JsonWebToken(request.Headers.Authorization!.Parameter);
        token.GetClaim(CampaignsClaims.Role).Value.ShouldBe(CampaignsRoles.Service);
        token.Subject.ShouldBe(ServiceTokens.Subject);
    }

    [Fact]
    public async Task Contacts_map_and_unknown_users_are_null()
    {
        var userId = Guid.NewGuid();
        var (client, _, http) = Create(request => request.RequestUri!.AbsolutePath.Contains(userId.ToString(), StringComparison.Ordinal)
            ? Json(HttpStatusCode.OK, $$"""{"userId":"{{userId}}","email":"vet@example.test","displayName":"Vet","role":"vet","clinicId":null,"clinicName":null,"isManager":true}""")
            : new HttpResponseMessage(HttpStatusCode.NotFound));
        using var _ = http;

        var contact = await client.FindContactAsync(userId, CancellationToken.None);

        contact.ShouldBe(new Contact(userId, "vet@example.test", "Vet", "vet", null, null, true, true));
        (await client.FindContactAsync(Guid.NewGuid(), CancellationToken.None)).ShouldBeNull();
    }

    [Fact]
    public async Task Unknown_clinics_are_not_found_and_failures_are_upstream_errors()
    {
        var (missing, _, missingHttp) = Create(_ => new HttpResponseMessage(HttpStatusCode.NotFound));
        var (broken, _, brokenHttp) = Create(_ => new HttpResponseMessage(HttpStatusCode.InternalServerError));
        var (garbled, _, garbledHttp) = Create(_ => Json(HttpStatusCode.OK, "not json"));
        var (empty, _, emptyHttp) = Create(_ => Json(HttpStatusCode.OK, "null"));
        var (down, _, downHttp) = Create(_ => throw new HttpRequestException("refused"));
        var (slow, _, slowHttp) = Create(_ => throw new TaskCanceledException("timeout"));
        using var a = missingHttp;
        using var b = brokenHttp;
        using var c = garbledHttp;
        using var d = emptyHttp;
        using var e = downHttp;
        using var f = slowHttp;

        await Should.ThrowAsync<ResourceNotFoundException>(() => missing.ResolveAudienceAsync(Guid.NewGuid(), AudienceFilter.Everyone, CancellationToken.None));
        await Should.ThrowAsync<UpstreamUnavailableException>(() => broken.FindContactAsync(Guid.NewGuid(), CancellationToken.None));
        await Should.ThrowAsync<UpstreamUnavailableException>(() => garbled.FindContactAsync(Guid.NewGuid(), CancellationToken.None));
        await Should.ThrowAsync<UpstreamUnavailableException>(() => empty.FindContactAsync(Guid.NewGuid(), CancellationToken.None));
        await Should.ThrowAsync<UpstreamUnavailableException>(() => down.FindContactAsync(Guid.NewGuid(), CancellationToken.None));
        await Should.ThrowAsync<UpstreamUnavailableException>(() => slow.FindContactAsync(Guid.NewGuid(), CancellationToken.None));
    }

    [Fact]
    public void Service_tokens_are_reused_until_shortly_before_they_expire()
    {
        var clock = new FakeTimeProvider(new DateTimeOffset(2026, 11, 2, 9, 0, 0, TimeSpan.Zero));
        var tokens = new ServiceTokens(Secret, clock);

        var first = tokens.Current();
        clock.Advance(TimeSpan.FromMinutes(3));
        var second = tokens.Current();
        clock.Advance(TimeSpan.FromMinutes(1.5));
        var third = tokens.Current();

        second.ShouldBe(first);
        third.ShouldNotBe(first);
    }
}
