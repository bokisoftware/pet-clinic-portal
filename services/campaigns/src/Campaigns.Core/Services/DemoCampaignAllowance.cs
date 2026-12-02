using Campaigns.Core.Entities;
using Campaigns.Core.Exceptions;
using Campaigns.Core.Interfaces;
using Campaigns.Core.Models;
using Microsoft.Extensions.Options;

namespace Campaigns.Core.Services;

public sealed class DemoCampaignAllowance(ICampaignStore store, IOptions<CampaignsOptions> options)
{
    private static readonly CampaignStatus[] Counted = [CampaignStatus.Scheduled, CampaignStatus.Sending, CampaignStatus.Sent];

    public async Task EnsureAsync(Caller caller, Campaign campaign, CancellationToken cancellationToken)
    {
        if (caller.DemoSession is not { } session)
        {
            return;
        }

        var limit = options.Value.DemoCampaignLimit;
        var used = await store.Campaigns.CountForDemoSessionAsync(session, campaign.Id, Counted, cancellationToken);
        if (used >= limit)
        {
            throw new DemoLimitReachedException($"A demo session can send {limit} campaigns. Start a new demo to send more.");
        }
    }
}
