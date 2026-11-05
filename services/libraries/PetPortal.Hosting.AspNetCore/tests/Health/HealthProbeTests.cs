using System.Net;
using PetPortal.Hosting.AspNetCore.Health;

namespace PetPortal.Hosting.AspNetCore.Tests.Health;

public sealed class HealthProbeTests
{
    private sealed class StubHandler(Func<HttpRequestMessage, HttpResponseMessage> respond) : HttpMessageHandler
    {
        public Uri? RequestedUri { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            RequestedUri = request.RequestUri;
            return Task.FromResult(respond(request));
        }
    }

    [Theory]
    [InlineData(null, "http://127.0.0.1:8080/health")]
    [InlineData("", "http://127.0.0.1:8080/health")]
    [InlineData("9090", "http://127.0.0.1:9090/health")]
    [InlineData("8081;8082", "http://127.0.0.1:8081/health")]
    [InlineData("http", "http://127.0.0.1:8080/health")]
    public void Target_uses_the_first_http_port(string? httpPorts, string expected)
    {
        HealthProbe.TargetFor(httpPorts).ShouldBe(new Uri(expected));
    }

    [Fact]
    public void The_probe_runs_only_with_the_health_argument()
    {
        HealthProbe.IsRequested(["--health"]).ShouldBeTrue();
        HealthProbe.IsRequested([]).ShouldBeFalse();
    }

    [Theory]
    [InlineData(HttpStatusCode.OK, 0)]
    [InlineData(HttpStatusCode.ServiceUnavailable, 1)]
    public async Task Exit_code_follows_the_health_status(HttpStatusCode status, int exitCode)
    {
        using var handler = new StubHandler(_ => new HttpResponseMessage(status));

        (await HealthProbe.RunAsync(new Uri("http://127.0.0.1:8080/health"), handler)).ShouldBe(exitCode);
        handler.RequestedUri.ShouldBe(new Uri("http://127.0.0.1:8080/health"));
    }

    [Fact]
    public async Task An_unreachable_service_is_unhealthy()
    {
        using var handler = new StubHandler(_ => throw new HttpRequestException("refused"));

        (await HealthProbe.RunAsync(new Uri("http://127.0.0.1:8080/health"), handler)).ShouldBe(1);
    }
}
