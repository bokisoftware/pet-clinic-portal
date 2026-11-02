namespace Campaigns.Api.Application.Mail;

public interface IMailSender
{
    Task SendAsync(OutgoingEmail email, CancellationToken cancellationToken);
}
