namespace Campaigns.Core.Models;

public sealed record EmailContent(
    string ClinicName,
    string Subject,
    string Body,
    string? CtaLabel,
    string? CtaLink,
    Uri? OpenPixel,
    Uri? Unsubscribe,
    bool DemoNotice);

public sealed record OutgoingEmail(
    string FromName,
    string FromAddress,
    string ToAddress,
    string ToName,
    string Subject,
    string Html,
    string Text,
    Uri? UnsubscribeUrl = null);

public sealed record RenderedEmail(string Html, string Text);
