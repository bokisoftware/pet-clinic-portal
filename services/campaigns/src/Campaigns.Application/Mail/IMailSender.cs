namespace Campaigns.Application.Mail;

public interface IMailSender
{
    Task SendAsync(OutgoingEmail email, CancellationToken cancellationToken);
}
