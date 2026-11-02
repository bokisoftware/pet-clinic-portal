namespace Campaigns.Api.Application.Mail;

public sealed record MailboxMessage(
    string Id,
    string From,
    IReadOnlyList<string> To,
    string Subject,
    DateTimeOffset ReceivedAt,
    string Html,
    string Text);
