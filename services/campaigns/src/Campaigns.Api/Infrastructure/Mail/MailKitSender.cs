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

    public static SecureSocketOptions SocketOptionsFor(SmtpSecurityMode security) => security switch
    {
        SmtpSecurityMode.StartTls => SecureSocketOptions.StartTls,
        SmtpSecurityMode.SslOnConnect => SecureSocketOptions.SslOnConnect,
        SmtpSecurityMode.Auto => SecureSocketOptions.Auto,
        _ => SecureSocketOptions.None,
    };

    public async Task SendAsync(OutgoingEmail email, CancellationToken cancellationToken)
    {
        var settings = options.Value;
        using var message = ToMime(email);
        using var client = new SmtpClient { Timeout = (int)TimeSpan.FromSeconds(settings.TimeoutSeconds).TotalMilliseconds };
        try
        {
            await client.ConnectAsync(settings.SmtpHost, settings.SmtpPort, SocketOptionsFor(settings.Security), cancellationToken);
        }
        catch (Exception exception) when (exception is SocketException or IOException or ProtocolException or SslHandshakeException or TimeoutException)
        {
            throw new UpstreamUnavailableException("The mail server is not reachable.", exception);
        }

        if (settings.HasCredentials)
        {
            try
            {
                await client.AuthenticateAsync(settings.SmtpUsername!.Trim(), settings.SmtpPassword ?? string.Empty, cancellationToken);
            }
            catch (Exception exception) when (exception is AuthenticationException or NotSupportedException)
            {
                throw new UpstreamUnavailableException("The mail server refused the SMTP username and password.", exception);
            }
        }

        await client.SendAsync(message, cancellationToken);
        await client.DisconnectAsync(true, cancellationToken);
    }
}
