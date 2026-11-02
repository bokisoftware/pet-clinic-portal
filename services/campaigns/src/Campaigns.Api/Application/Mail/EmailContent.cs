namespace Campaigns.Api.Application.Mail;

public sealed record EmailContent(
    string ClinicName,
    string Subject,
    string Body,
    string? CtaLabel,
    string? CtaLink,
    Uri? OpenPixel,
    Uri? Unsubscribe,
    bool DemoNotice);
