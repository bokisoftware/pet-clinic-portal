namespace Campaigns.Api.Application.Mail;

public interface IMailbox
{
    Task<IReadOnlyList<MailboxSummary>> SearchByRecipientAsync(string address, CancellationToken cancellationToken);

    Task<MailboxMessage?> FindAsync(string id, CancellationToken cancellationToken);

    Task MarkReadAsync(string id, CancellationToken cancellationToken);
}
