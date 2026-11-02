namespace Campaigns.Api.Application.Mail;

public sealed class MailOptions
{
    public const string SectionName = "Mail";

    public string SmtpHost { get; set; } = "mailpit";

    public int SmtpPort { get; set; } = 1025;

    public string MailpitUrl { get; set; } = "http://mailpit:8025";

    public int TimeoutSeconds { get; set; } = 10;
}
