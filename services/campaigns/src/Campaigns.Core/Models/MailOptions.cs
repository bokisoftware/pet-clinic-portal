using System.Net.Mail;

namespace Campaigns.Core.Models;

public sealed class MailOptions
{
    public const string SectionName = "Mail";
    public const string DefaultFromAddress = "no-reply@petportal.local";

    public string SmtpHost { get; set; } = "mailpit";

    public int SmtpPort { get; set; } = 1025;

    public string? SmtpUsername { get; set; }

    public string? SmtpPassword { get; set; }

    public string SmtpSecurity { get; set; } = nameof(SmtpSecurityMode.None);

    public string FromAddress { get; set; } = DefaultFromAddress;

    public string? FromName { get; set; }

    public int TimeoutSeconds { get; set; } = 10;

    public bool HasCredentials => !string.IsNullOrWhiteSpace(SmtpUsername);

    public SmtpSecurityMode Security => ParseSecurity(SmtpSecurity) ?? SmtpSecurityMode.None;

    public string? SenderName => string.IsNullOrWhiteSpace(FromName) ? null : FromName.Trim();

    public static SmtpSecurityMode? ParseSecurity(string? value) =>
        !string.IsNullOrWhiteSpace(value)
        && !char.IsAsciiDigit(value.Trim()[0])
        && Enum.TryParse<SmtpSecurityMode>(value.Trim(), ignoreCase: true, out var security)
        && Enum.IsDefined(security)
            ? security
            : null;

    public static bool IsEmailAddress(string? value) =>
        !string.IsNullOrWhiteSpace(value)
        && MailAddress.TryCreate(value.Trim(), out var address)
        && string.Equals(address.Address, value.Trim(), StringComparison.Ordinal);
}

public enum SmtpSecurityMode
{
    None,
    StartTls,
    SslOnConnect,
    Auto,
}
