using System.Net;
using System.Text;
using Campaigns.Api.Application.Directory;
using Campaigns.Api.Application.Mail;
using Campaigns.Api.Infrastructure.Mail;
using Campaigns.UnitTests.Support;
using Microsoft.Extensions.Options;

namespace Campaigns.UnitTests.Infrastructure;

public sealed class MailTests
{
    [Fact]
    public void Messages_carry_both_parts_and_the_unsubscribe_header()
    {
        var email = new OutgoingEmail("North Paws", "no-reply@petportal.local", "sam@example.test", "Sam", "Hi", "<p>Hi</p>", "Hi", new Uri("https://portal.example/u/abc"));

        using var message = MailKitSender.ToMime(email);

        message.From.Mailboxes.Single().ToString().ShouldBe("\"North Paws\" <no-reply@petportal.local>");
        message.To.Mailboxes.Single().Address.ShouldBe("sam@example.test");
        message.Headers["List-Unsubscribe"].ShouldBe("<https://portal.example/u/abc>");
        message.HtmlBody!.ShouldContain("<p>Hi</p>");
        message.TextBody!.ShouldContain("Hi");
    }

    [Fact]
    public async Task An_unreachable_smtp_server_is_an_upstream_error()
    {
        var sender = new MailKitSender(Options.Create(new MailOptions { SmtpHost = "127.0.0.1", SmtpPort = 9, TimeoutSeconds = 1 }));
        var email = new OutgoingEmail("A", "a@example.test", "b@example.test", "B", "S", "<p>x</p>", "x");

        await Should.ThrowAsync<UpstreamUnavailableException>(() => sender.SendAsync(email, CancellationToken.None));
    }

    [Fact]
    public async Task Mailpit_failures_are_upstream_errors_and_missing_messages_are_null()
    {
        using var missingHttp = new HttpClient(new StubHandler(_ => new HttpResponseMessage(HttpStatusCode.NotFound))) { BaseAddress = new Uri("http://mailpit.test/") };
        using var brokenHttp = new HttpClient(new StubHandler(_ => new HttpResponseMessage(HttpStatusCode.BadGateway))) { BaseAddress = new Uri("http://mailpit.test/") };
        using var garbledHttp = new HttpClient(new StubHandler(_ => new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent("<html>", Encoding.UTF8, "application/json") })) { BaseAddress = new Uri("http://mailpit.test/") };
        using var downHttp = new HttpClient(new StubHandler(_ => throw new HttpRequestException("refused"))) { BaseAddress = new Uri("http://mailpit.test/") };
        using var slowHttp = new HttpClient(new StubHandler(_ => throw new TaskCanceledException("timeout"))) { BaseAddress = new Uri("http://mailpit.test/") };

        (await new MailpitMailbox(missingHttp).FindAsync("abc", CancellationToken.None)).ShouldBeNull();
        await Should.ThrowAsync<UpstreamUnavailableException>(() => new MailpitMailbox(brokenHttp).SearchByRecipientAsync("a@example.test", CancellationToken.None));
        await Should.ThrowAsync<UpstreamUnavailableException>(() => new MailpitMailbox(brokenHttp).MarkReadAsync("abc", CancellationToken.None));
        await Should.ThrowAsync<UpstreamUnavailableException>(() => new MailpitMailbox(garbledHttp).FindAsync("abc", CancellationToken.None));
        await Should.ThrowAsync<UpstreamUnavailableException>(() => new MailpitMailbox(downHttp).FindAsync("abc", CancellationToken.None));
        await Should.ThrowAsync<UpstreamUnavailableException>(() => new MailpitMailbox(slowHttp).FindAsync("abc", CancellationToken.None));
    }

    [Theory]
    [InlineData("Elm Street Vets Your pet’s vaccination is due – schedule a visit It’s time to keep…", "It’s time to keep…")]
    [InlineData("  Elm  Street Vets\n\tYour pet’s vaccination  is due – schedule a visit   It’s time", "It’s time")]
    [InlineData("Elm Street VetsYour pet’s vaccination is due – schedule a visit It’s time", "It’s time")]
    [InlineData("Your pet’s vaccination is due – schedule a visit It’s time", "It’s time")]
    [InlineData("Elm Street Vets It’s time", "It’s time")]
    [InlineData("Elm Street Vets Your pet’s vaccination is due – schedule a visit", "")]
    [InlineData("Elm Street Vetsworth says hi", "Elm Street Vetsworth says hi")]
    [InlineData("It’s time to keep your pet protected", "It’s time to keep your pet protected")]
    public void Snippets_start_at_the_body_text(string snippet, string expected) =>
        MailpitSnippet.WithoutHeading(snippet, "Elm Street Vets", "Your pet’s vaccination is due – schedule a visit").ShouldBe(expected);

    [Fact]
    public void Snippets_without_a_sender_or_subject_stay_as_they_are()
    {
        MailpitSnippet.WithoutHeading(" Hello there ", string.Empty, string.Empty).ShouldBe("Hello there");
        MailpitSnippet.WithoutHeading("a.b (c) Rest", "a.b", "(c)").ShouldBe("Rest");
    }

    [Fact]
    public async Task Search_results_map_names_and_addresses()
    {
        using var http = new HttpClient(new StubHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(
                """{"messages":[{"ID":"m1","From":{"Name":"","Address":"no-reply@petportal.local"},"To":[{"Name":"Sam","Address":"sam@example.test"},{"Name":"","Address":""}],"Subject":null,"Snippet":"Hi","Created":"2026-11-02T09:00:00Z","Read":true},{"ID":"m2","From":{"Name":"North Paws","Address":"no-reply@petportal.local"},"To":null,"Subject":"S","Snippet":"North Paws S Body text","Created":"2026-11-02T08:00:00Z","Read":false},{"ID":"m3","From":null,"To":null,"Subject":"S","Snippet":null,"Created":"2026-11-02T08:00:00Z","Read":false}]}""",
                Encoding.UTF8,
                "application/json"),
        }))
        { BaseAddress = new Uri("http://mailpit.test/") };

        var found = await new MailpitMailbox(http).SearchByRecipientAsync("sam@example.test", CancellationToken.None);

        found.Count.ShouldBe(3);
        found[0].From.ShouldBe("no-reply@petportal.local");
        found[0].To.ShouldBe(["sam@example.test"]);
        found[0].Subject.ShouldBe(string.Empty);
        found[0].Read.ShouldBeTrue();
        found[0].Snippet.ShouldBe("Hi");
        found[1].Snippet.ShouldBe("Body text");
        found[2].From.ShouldBe(string.Empty);
        found[2].To.ShouldBeEmpty();
        found[2].Snippet.ShouldBe(string.Empty);
    }
}
