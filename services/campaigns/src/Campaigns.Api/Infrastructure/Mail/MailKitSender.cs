using System.Net.Sockets;
using Campaigns.Api.Application.Directory;
using Campaigns.Api.Application.Mail;
using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Options;
using MimeKit;

namespace Campaigns.Api.Infrastructure.Mail;

public sealed class MailKitSender(IOptions<MailOptions> options) : IMailSender
{
    public static MimeMessage ToMime(OutgoingEmail email)
    {
        ArgumentNullException.ThrowIfNull(email);
        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(email.FromName, email.FromAddress));
        message.To.Add(new MailboxAddress(email.ToName, email.ToAddress));
        message.Subject = email.Subject;
        if (email.UnsubscribeUrl is { } unsubscribe)
        {
            message.Headers.Add("List-Unsubscribe", $"<{unsubscribe.AbsoluteUri}>");
        }

        message.Body = new BodyBuilder { HtmlBody = email.Html, TextBody = email.Text }.ToMessageBody();
        return message;
    }

    public async Task SendAsync(OutgoingEmail email, CancellationToken cancellationToken)
    {
        using var message = ToMime(email);
        using var client = new SmtpClient { Timeout = (int)TimeSpan.FromSeconds(options.Value.TimeoutSeconds).TotalMilliseconds };
        try
        {
            await client.ConnectAsync(options.Value.SmtpHost, options.Value.SmtpPort, SecureSocketOptions.None, cancellationToken);
        }
        catch (Exception exception) when (exception is SocketException or IOException or ProtocolException or SslHandshakeException or TimeoutException)
        {
            throw new UpstreamUnavailableException("The mail server is not reachable.", exception);
        }

        await client.SendAsync(message, cancellationToken);
        await client.DisconnectAsync(true, cancellationToken);
    }
}
