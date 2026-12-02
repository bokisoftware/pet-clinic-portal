using Campaigns.Core.Models;

namespace Campaigns.Core.Interfaces;

public interface IMailSender
{
    Task SendAsync(OutgoingEmail email, CancellationToken cancellationToken);
}
