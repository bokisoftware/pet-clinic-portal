using System.Text.RegularExpressions;
using Campaigns.Api.Application.Access;
using Campaigns.Api.Application.Directory;
using Campaigns.Api.Application.Mail;

namespace Campaigns.Api.Application.Mailbox;

public sealed partial class MailboxService(IMailbox mailbox, IPortalDirectory directory)
{
    public async Task<IReadOnlyList<MailboxSummary>> ListAsync(Caller caller, CancellationToken cancellationToken)
    {
        var address = await AddressOfAsync(caller, cancellationToken);
        if (address is null)
        {
            return [];
        }

        var found = await mailbox.SearchByRecipientAsync(address, cancellationToken);
        return found
            .Where(message => message.To.Contains(address, StringComparer.OrdinalIgnoreCase))
            .OrderByDescending(message => message.ReceivedAt)
            .ToList();
    }

    public async Task<MailboxMessage> OpenAsync(Caller caller, string id, CancellationToken cancellationToken)
    {
        if (string.IsNullOrEmpty(id) || !MessageId().IsMatch(id))
        {
            throw NotFound(id);
        }

        var mine = await ListAsync(caller, cancellationToken);
        if (!mine.Any(message => string.Equals(message.Id, id, StringComparison.Ordinal)))
        {
            throw NotFound(id);
        }

        var message = await mailbox.FindAsync(id, cancellationToken) ?? throw NotFound(id);
        await mailbox.MarkReadAsync(id, cancellationToken);
        return message;
    }

    private static ResourceNotFoundException NotFound(string id) => new($"Message {id} was not found.");

    private async Task<string?> AddressOfAsync(Caller caller, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(caller);
        var contact = await directory.FindContactAsync(caller.UserId, cancellationToken);
        return string.IsNullOrWhiteSpace(contact?.Email) ? null : contact.Email.Trim();
    }

    [GeneratedRegex("^[A-Za-z0-9_-]{1,64}$")]
    private static partial Regex MessageId();
}
