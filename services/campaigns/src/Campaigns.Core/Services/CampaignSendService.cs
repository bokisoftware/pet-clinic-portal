using Campaigns.Core.Constants;
using Campaigns.Core.Entities;
using Campaigns.Core.Exceptions;
using Campaigns.Core.Interfaces;
using Campaigns.Core.Models;
using PetPortal.Primitives;

namespace Campaigns.Core.Services;

public sealed class CampaignSendService(
    ICampaignStore store,
    CampaignReader reader,
    IPortalDirectory directory,
    DemoCampaignAllowance allowance,
    DispatchSignal signal,
    TimeProvider timeProvider)
{
    public async Task<CampaignView> SendAsync(Caller caller, Guid id, DateTimeOffset? scheduledAt, CancellationToken cancellationToken)
    {
        var campaign = await reader.ManagedAsync(caller, id, cancellationToken);
        if (!campaign.IsEditable)
        {
            throw new DomainRuleException($"A {campaign.Status.ToName()} campaign cannot be sent again.");
        }

        await allowance.EnsureAsync(caller, campaign, cancellationToken);
        var audience = await directory.ResolveAudienceAsync(campaign.ClinicId, campaign.Audience, cancellationToken);
        if (audience.Recipients.Count == 0)
        {
            throw new EmptyAudienceException("No owner matches this audience.");
        }

        campaign.RecordClinicName(audience.ClinicName);
        var now = timeProvider.GetUtcNow();
        if (scheduledAt is { } at)
        {
            campaign.Schedule(at, now);
        }
        else
        {
            campaign.StartSending(now);
        }

        await store.SaveChangesAsync(cancellationToken);
        if (campaign.Status == CampaignStatus.Sending)
        {
            signal.Notify();
        }

        return await reader.ViewAsync(campaign, cancellationToken);
    }
}
