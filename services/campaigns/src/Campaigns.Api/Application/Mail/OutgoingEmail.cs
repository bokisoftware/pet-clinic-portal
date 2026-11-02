namespace Campaigns.Api.Application.Mail;

public sealed record OutgoingEmail(
    string FromName,
    string FromAddress,
    string ToAddress,
    string ToName,
    string Subject,
    string Html,
    string Text,
    Uri? UnsubscribeUrl = null);
