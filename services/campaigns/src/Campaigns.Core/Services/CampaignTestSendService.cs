using Campaigns.Core.Dtos;
using Campaigns.Core.Entities;
using Campaigns.Core.Interfaces;
using Campaigns.Core.Models;
using PetPortal.Primitives;

namespace Campaigns.Core.Services;

public sealed class CampaignTestSendService(
    ICampaignStore store,
    CampaignReader reader,
    CampaignAccess access,
    IPortalDirectory directory,
    DeliverySender sender)
{
    public async Task<TestSendResult> SendAsync(Caller caller, Guid id, CancellationToken cancellationToken)
    {
        var campaign = await reader.ManagedAsync(caller, id, cancellationToken);
        var contact = await access.ContactAsync(caller.UserId, cancellationToken)
            ?? throw new ResourceNotFoundException("Your account was not found.");
        if (campaign.ClinicName is null)
        {
            var audience = await directory.ResolveAudienceAsync(campaign.ClinicId, campaign.Audience, cancellationToken);
            campaign.RecordClinicName(audience.ClinicName);
        }

        var emailedTo = campaign.Email && !string.IsNullOrWhiteSpace(contact.Email)
            ? await DeliverAsync(campaign, contact, caller.UserId, DeliveryChannel.Email, cancellationToken)
            : null;
        if (campaign.InApp)
        {
            await DeliverAsync(campaign, contact, caller.UserId, DeliveryChannel.InApp, cancellationToken);
        }

        await store.SaveChangesAsync(cancellationToken);
        return new TestSendResult(emailedTo, campaign.InApp);
    }

    private async Task<string?> DeliverAsync(Campaign campaign, Contact contact, Guid userId, DeliveryChannel channel, CancellationToken cancellationToken)
    {
        var delivery = Delivery.Create(campaign.Id, userId, contact.Email, contact.DisplayName, channel, isTest: true);
        store.Deliveries.Add(delivery);
        await sender.DeliverAsync(campaign, delivery, cancellationToken);
        return delivery.Status == DeliveryStatus.Sent ? delivery.Email : null;
    }
}
