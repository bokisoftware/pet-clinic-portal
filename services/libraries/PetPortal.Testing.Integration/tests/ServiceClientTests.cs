using System.Net;
using System.Text;

namespace PetPortal.Testing.Integration.Tests;

public sealed class ServiceClientTests
{
    [Fact]
    public async Task Requests_carry_the_bearer_token_and_a_json_body()
    {
        using var handler = new RecordingHandler(HttpStatusCode.OK, """{"status":"draft"}""");
        using var http = new HttpClient(handler) { BaseAddress = new Uri("http://service.test") };
        var client = new ServiceClient(http);

        var answer = await client.JsonAsync(HttpMethod.Post, "/things", "token", new { name = "Max" });

        answer.GetProperty("status").GetString().ShouldBe("draft");
        handler.Authorization.ShouldBe("Bearer token");
        handler.Body.ShouldBe("""{"name":"Max"}""");
        client.Http.ShouldBeSameAs(http);
    }

    [Fact]
    public async Task Typed_reads_and_status_checks_use_the_same_request()
    {
        using var handler = new RecordingHandler(HttpStatusCode.OK, """{"name":"Luna"}""");
        using var http = new HttpClient(handler) { BaseAddress = new Uri("http://service.test") };
        var client = new ServiceClient(http);

        (await client.GetAsync<Named>("/things/1", "token")).Name.ShouldBe("Luna");
        (await client.SendJsonAsync<Named>(HttpMethod.Put, "/things/1", "token")).Name.ShouldBe("Luna");
        (await client.StatusOfAsync(HttpMethod.Get, "/things/1", token: null)).ShouldBe(HttpStatusCode.OK);
        handler.Authorization.ShouldBeNull();
    }

    [Fact]
    public async Task An_empty_answer_reads_as_an_undefined_element()
    {
        using var handler = new RecordingHandler(HttpStatusCode.NoContent, string.Empty);
        using var http = new HttpClient(handler) { BaseAddress = new Uri("http://service.test") };

        var answer = await new ServiceClient(http).JsonAsync(HttpMethod.Delete, "/things/1", "token", expected: HttpStatusCode.NoContent);

        answer.ValueKind.ShouldBe(System.Text.Json.JsonValueKind.Undefined);
    }

    private sealed record Named(string Name);

    private sealed class RecordingHandler(HttpStatusCode status, string answer) : HttpMessageHandler
    {
        public string? Authorization { get; private set; }

        public string? Body { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Authorization = request.Headers.Authorization?.ToString();
            Body = request.Content is null ? null : await request.Content.ReadAsStringAsync(cancellationToken);
            return new HttpResponseMessage(status) { Content = new StringContent(answer, Encoding.UTF8, "application/json") };
        }
    }
}
