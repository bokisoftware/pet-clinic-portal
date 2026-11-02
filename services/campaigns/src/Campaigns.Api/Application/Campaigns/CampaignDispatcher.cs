using Campaigns.Api.Application.Directory;
using Campaigns.Api.Application.Events;
using Campaigns.Api.Application.Outbox;
using Campaigns.Api.Application.Persistence;
using Campaigns.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace Campaigns.Api.Application.Campaigns;

public sealed partial class CampaignDispatcher(
    ICampaignStore store,
    IPortalDirectory directory,
    DeliverySender sender,
    TimeProvider timeProvider,
    ILogger<CampaignDispatcher> logger)
{
    public const string LockName = "petportal.campaigns.dispatch";

    public async Task<int> RunOnceAsync(CancellationToken cancellationToken)
    {
        if (!await store.TryAcquireSessionLockAsync(LockName, cancellationToken))
        {
            return 0;
        }

        try
        {
            var now = timeProvider.GetUtcNow();
            var due = await store.Campaigns
                .Where(campaign => campaign.Status == CampaignStatus.Scheduled && campaign.ScheduledAt <= now)
                .ToListAsync(cancellationToken);
            foreach (var campaign in due)
            {
                campaign.StartSending(now);
            }

            if (due.Count > 0)
            {
                await store.SaveChangesAsync(cancellationToken);
            }

            var sending = await store.Campaigns
                .Where(campaign => campaign.Status == CampaignStatus.Sending)
                .OrderBy(campaign => campaign.UpdatedAt)
                .ToListAsync(cancellationToken);
            foreach (var campaign in sending)
            {
                await SendAsync(campaign, cancellationToken);
            }

            return sending.Count;
        }
        finally
        {
            await store.ReleaseSessionLockAsync(LockName);
        }
    }

    private async Task SendAsync(Campaign campaign, CancellationToken cancellationToken)
    {
        var deliveries = await store.Deliveries
            .Where(delivery => delivery.CampaignId == campaign.Id && !delivery.IsTest)
            .ToListAsync(cancellationToken);
        if (deliveries.Count == 0)
        {
            deliveries = await CreateDeliveriesAsync(campaign, cancellationToken);
        }

        foreach (var delivery in deliveries.Where(delivery => delivery.Status == DeliveryStatus.Pending))
        {
            await sender.DeliverAsync(campaign, delivery, cancellationToken);
            await store.SaveChangesAsync(cancellationToken);
        }

        var now = timeProvider.GetUtcNow();
        var recipients = deliveries.Select(delivery => delivery.UserId).Distinct().Count();
        campaign.MarkSent(now);
        store.OutboxMessages.Add(CampaignEvents.Sent(new CampaignSentData(campaign.Id, campaign.ClinicId, recipients), now));
        await store.SaveChangesAsync(cancellationToken);
        var failed = deliveries.Count(delivery => delivery.Status == DeliveryStatus.Failed);
        LogSent(campaign.Id, recipients, failed);
    }

    private async Task<List<Delivery>> CreateDeliveriesAsync(Campaign campaign, CancellationToken cancellationToken)
    {
        var audience = await directory.ResolveAudienceAsync(campaign.ClinicId, campaign.Audience, cancellationToken);
        campaign.RecordClinicName(audience.ClinicName);
        var unsubscribed = (await store.Unsubscribes
            .Where(unsubscribe => unsubscribe.ClinicId == campaign.ClinicId)
            .Select(unsubscribe => unsubscribe.UserId)
            .ToListAsync(cancellationToken)).ToHashSet();
        var deliveries = new List<Delivery>();
        foreach (var recipient in audience.Recipients.DistinctBy(recipient => recipient.UserId))
        {
            if (campaign.InApp)
            {
                deliveries.Add(Delivery.Create(campaign.Id, recipient.UserId, recipient.Email, recipient.DisplayName, DeliveryChannel.InApp));
            }

            if (campaign.Email && !unsubscribed.Contains(recipient.UserId))
            {
                deliveries.Add(Delivery.Create(campaign.Id, recipient.UserId, recipient.Email, recipient.DisplayName, DeliveryChannel.Email));
            }
        }

        store.Deliveries.AddRange(deliveries);
        await store.SaveChangesAsync(cancellationToken);
        return deliveries;
    }

    [LoggerMessage(EventId = 4101, Level = LogLevel.Information, Message = "Campaign {CampaignId} sent to {Recipients} recipients, {Failed} deliveries failed")]
    private partial void LogSent(Guid campaignId, int recipients, int failed);
}
