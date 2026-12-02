using Campaigns.Core.Dtos;
using Campaigns.Core.Entities;
using Campaigns.Core.Interfaces;
using Microsoft.Extensions.Logging;

namespace Campaigns.Core.Services;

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
            var due = await store.Campaigns.ListScheduledDueAsync(now, cancellationToken);
            foreach (var campaign in due)
            {
                campaign.StartSending(now);
            }

            if (due.Count > 0)
            {
                await store.SaveChangesAsync(cancellationToken);
            }

            var sending = await store.Campaigns.ListSendingAsync(cancellationToken);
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
        var deliveries = (await store.Deliveries.ListForCampaignAsync(campaign.Id, cancellationToken)).ToList();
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
        store.Outbox.Add(CampaignEventFactory.Sent(new CampaignSentData(campaign.Id, campaign.ClinicId, recipients), now));
        await store.SaveChangesAsync(cancellationToken);
        var failed = deliveries.Count(delivery => delivery.Status == DeliveryStatus.Failed);
        LogSent(campaign.Id, recipients, failed);
    }

    private async Task<List<Delivery>> CreateDeliveriesAsync(Campaign campaign, CancellationToken cancellationToken)
    {
        var audience = await directory.ResolveAudienceAsync(campaign.ClinicId, campaign.Audience, cancellationToken);
        campaign.RecordClinicName(audience.ClinicName);
        var unsubscribed = await store.Unsubscribes.UsersOfClinicAsync(campaign.ClinicId, cancellationToken);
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

public sealed class DispatchSignal : IDisposable
{
    private readonly SemaphoreSlim _signal = new(0, 1);

    public void Notify()
    {
        try
        {
            _signal.Release();
        }
        catch (SemaphoreFullException)
        {
        }
    }

    public Task<bool> WaitAsync(TimeSpan timeout, CancellationToken cancellationToken) => _signal.WaitAsync(timeout, cancellationToken);

    public void Dispose() => _signal.Dispose();
}
