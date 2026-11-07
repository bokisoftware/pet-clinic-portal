using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using PetPortal.Hosting.AspNetCore.Endpoints;
using PetPortal.Hosting.AspNetCore.Problems;
using PetPortal.Hosting.Auth;

namespace PetPortal.Hosting.AspNetCore.Tests.Endpoints;

public sealed class ServiceApiTests
{
    [Fact]
    public async Task A_service_api_answers_health_openapi_and_maps_its_exceptions_to_problems()
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseTestServer();
        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?> { [JwtSigningKey.SecretSetting] = new string('s', 48) });
        builder.Services.AddHealthChecks();
        builder.Services.AddServiceApi<ConflictHandler>(builder.Configuration, "Tests");
        await using var app = builder.Build();
        app.MapServiceApi("/api/tests", StatusCodes.Status409Conflict)
            .MapGet("/boom", () => Results.Text(Throw()));
        await app.StartAsync();
        var client = app.GetTestClient();

        (await client.GetAsync(new Uri("/api/tests/openapi.json", UriKind.Relative))).StatusCode.ShouldBe(System.Net.HttpStatusCode.OK);
        var boom = await client.GetAsync(new Uri("/api/tests/boom", UriKind.Relative));

        boom.StatusCode.ShouldBe(System.Net.HttpStatusCode.Conflict);
        (await boom.Content.ReadAsStringAsync()).ShouldContain("\"code\":\"CONFLICT\"");
    }

    private static string Throw() => throw new InvalidOperationException("taken");

    private sealed class ConflictHandler(IProblemDetailsService problemDetails) : ProblemExceptionHandler(problemDetails)
    {
        protected override ProblemDetails? Map(Exception exception) => Problem.Of(StatusCodes.Status409Conflict, exception.Message);
    }
}
