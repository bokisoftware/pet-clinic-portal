namespace Campaigns.Api.Application.Mail;

public sealed record MailboxSummary(
    string Id,
    string From,
    IReadOnlyList<string> To,
    string Subject,
    string Snippet,
    DateTimeOffset ReceivedAt,
    bool Read);
