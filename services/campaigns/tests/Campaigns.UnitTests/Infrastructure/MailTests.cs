using Campaigns.Api.Application.Directory;
using Campaigns.Api.Application.Mail;
using Campaigns.Api.Infrastructure.Mail;
using Campaigns.UnitTests.Support;
using MailKit.Security;
using Microsoft.Extensions.Options;

namespace Campaigns.UnitTests.Infrastructure;

public sealed class MailTests
{
    private static readonly OutgoingEmail Email = new("North Paws", "no-reply@petportal.local", "sam@example.test", "Sam", "Hi", "<p>Hi</p>", "Hi");

    private static MailKitSender SenderFor(FakeSmtpServer server, string? username = null, string? password = null) =>
        new(Options.Create(new MailOptions
        {
            SmtpHost = "127.0.0.1",
            SmtpPort = server.Port,
            SmtpUsername = username,
            SmtpPassword = password,
            TimeoutSeconds = 5,
        }));

    [Fact]
    public void Messages_carry_both_parts_and_the_unsubscribe_header()
    {
        var email = Email with { UnsubscribeUrl = new Uri("https://portal.example/u/abc") };

        using var message = MailKitSender.ToMime(email);

        message.From.Mailboxes.Single().ToString().ShouldBe("\"North Paws\" <no-reply@petportal.local>");
        message.To.Mailboxes.Single().Address.ShouldBe("sam@example.test");
        message.Headers["List-Unsubscribe"].ShouldBe("<https://portal.example/u/abc>");
        message.HtmlBody!.ShouldContain("<p>Hi</p>");
        message.TextBody!.ShouldContain("Hi");
    }

    [Theory]
    [InlineData(SmtpSecurityMode.None, SecureSocketOptions.None)]
    [InlineData(SmtpSecurityMode.StartTls, SecureSocketOptions.StartTls)]
    [InlineData(SmtpSecurityMode.SslOnConnect, SecureSocketOptions.SslOnConnect)]
    [InlineData(SmtpSecurityMode.Auto, SecureSocketOptions.Auto)]
    public void Each_security_setting_maps_to_its_socket_option(SmtpSecurityMode security, SecureSocketOptions expected) =>
        MailKitSender.SocketOptionsFor(security).ShouldBe(expected);

    [Fact]
    public async Task Without_a_username_the_sender_never_authenticates()
    {
        await using var server = new FakeSmtpServer();

        await SenderFor(server).SendAsync(Email, CancellationToken.None);
        await SenderFor(server, username: "  ", password: "ignored").SendAsync(Email, CancellationToken.None);

        server.Lines.ShouldNotContain(line => line.StartsWith("AUTH", StringComparison.OrdinalIgnoreCase));
        server.Lines.Count(line => line.StartsWith("MAIL FROM:<no-reply@petportal.local>", StringComparison.OrdinalIgnoreCase)).ShouldBe(2);
        server.Lines.ShouldContain(line => line.StartsWith("RCPT TO:<sam@example.test>", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task With_a_username_the_sender_authenticates_before_sending()
    {
        await using var server = new FakeSmtpServer();

        await SenderFor(server, username: " postmark-token ", password: "postmark-token").SendAsync(Email, CancellationToken.None);

        server.PlainCredentials.ShouldBe("|postmark-token|postmark-token");
        var lines = server.Lines;
        lines.ToList().FindIndex(line => line.StartsWith("AUTH", StringComparison.OrdinalIgnoreCase))
            .ShouldBeLessThan(lines.ToList().FindIndex(line => line.StartsWith("MAIL FROM", StringComparison.OrdinalIgnoreCase)));
    }

    [Fact]
    public async Task Refused_or_unsupported_credentials_are_an_upstream_error()
    {
        await using var refusing = new FakeSmtpServer(acceptsAuth: false);
        await using var withoutAuth = new FakeSmtpServer(offersAuth: false);

        (await Should.ThrowAsync<UpstreamUnavailableException>(() => SenderFor(refusing, "user", "wrong").SendAsync(Email, CancellationToken.None)))
            .Message.ShouldContain("refused the SMTP username and password");
        await Should.ThrowAsync<UpstreamUnavailableException>(() => SenderFor(withoutAuth, "user", "secret").SendAsync(Email, CancellationToken.None));
        refusing.Lines.ShouldNotContain(line => line.StartsWith("MAIL FROM", StringComparison.OrdinalIgnoreCase));
        withoutAuth.Lines.ShouldNotContain(line => line.StartsWith("MAIL FROM", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task An_unreachable_smtp_server_is_an_upstream_error()
    {
        var sender = new MailKitSender(Options.Create(new MailOptions { SmtpHost = "127.0.0.1", SmtpPort = 9, TimeoutSeconds = 1 }));

        await Should.ThrowAsync<UpstreamUnavailableException>(() => sender.SendAsync(Email, CancellationToken.None));
    }
}
