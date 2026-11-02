using Campaigns.Api.Application.Directory;
using Campaigns.Api.Application.Events;
using Campaigns.Api.Application.Mail;
using Campaigns.Api.Application.Outbox;
using Campaigns.Api.Application.Persistence;
using Campaigns.Api.Domain;

namespace Campaigns.Api.Application.Campaigns;

public sealed class DeliverySender(ICampaignStore store, IMailSender mail, CampaignMail composer, TimeProvider timeProvider)
{
    public const string NoEmailAddress = "The recipient has no email address.";

    public async Task DeliverAsync(Campaign campaign, Delivery delivery, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(campaign);
        ArgumentNullException.ThrowIfNull(delivery);
        if (delivery.Channel == DeliveryChannel.InApp)
        {
            var now = timeProvider.GetUtcNow();
            store.OutboxMessages.Add(CampaignEvents.Message(
                new CampaignMessageData(
                    delivery.Id,
                    campaign.Id,
                    campaign.ClinicId,
                    delivery.UserId,
                    CampaignMail.TitleFor(campaign, delivery),
                    campaign.Body,
                    campaign.CtaUrl),
                now));
            Delivered(delivery, now);
            return;
        }

        if (string.IsNullOrEmpty(delivery.Email))
        {
            delivery.MarkFailed(NoEmailAddress, timeProvider.GetUtcNow());
            return;
        }

        try
        {
            await mail.SendAsync(composer.Compose(campaign, delivery), cancellationToken);
        }
        catch (Exception exception) when (exception is not (OperationCanceledException or UpstreamUnavailableException))
        {
            delivery.MarkFailed(exception.Message, timeProvider.GetUtcNow());
            return;
        }

        Delivered(delivery, timeProvider.GetUtcNow());
    }

    private void Delivered(Delivery delivery, DateTimeOffset at)
    {
        delivery.MarkSent(at);
        store.DeliveryEvents.Add(DeliveryEvent.Create(delivery.Id, DeliveryEventKind.Delivered, at));
    }
}
