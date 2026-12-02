using Campaigns.Core.Constants;
using Campaigns.Core.Dtos;
using Campaigns.Core.Entities;
using Campaigns.Core.Interfaces;
using Campaigns.Core.Models;
using PetPortal.Primitives;

namespace Campaigns.Core.Services;

public sealed class CampaignService(ICampaignStore store, CampaignReader reader, CampaignAccess access, TimeProvider timeProvider)
{
    public const int ListLimit = 200;

    public async Task<IReadOnlyList<CampaignView>> ListAsync(Caller caller, Guid? clinicId, string? status, CancellationToken cancellationToken)
    {
        CampaignStatus? wanted = null;
        if (status is not null)
        {
            wanted = DomainNames.TryParseCampaignStatus(status, out var parsed)
                ? parsed
                : throw new DomainValidationException("status", "Use draft, scheduled, sending, sent or cancelled.");
        }

        var scope = await access.ListScopeAsync(caller, clinicId, cancellationToken);
        var campaigns = await store.Campaigns.ListAsync(scope, wanted, ListLimit, cancellationToken);
        return await reader.ViewsAsync(campaigns, cancellationToken);
    }

    public async Task<CampaignView> CreateAsync(Caller caller, Guid? clinicId, CampaignContent content, CancellationToken cancellationToken)
    {
        var clinic = await access.ClinicForNewCampaignAsync(caller, clinicId, cancellationToken);
        var campaign = Campaign.Create(clinic, content, caller.UserId, caller.DemoSession, timeProvider.GetUtcNow());
        store.Campaigns.Add(campaign);
        await store.SaveChangesAsync(cancellationToken);
        return new CampaignView(campaign, CampaignSummary.Empty);
    }

    public async Task<CampaignView> GetAsync(Caller caller, Guid id, CancellationToken cancellationToken) =>
        await reader.ViewAsync(await reader.ManagedAsync(caller, id, cancellationToken), cancellationToken);

    public async Task<CampaignView> UpdateAsync(Caller caller, Guid id, CampaignPatch patch, CancellationToken cancellationToken)
    {
        var campaign = await reader.ManagedAsync(caller, id, cancellationToken);
        campaign.Edit(patch.ApplyTo(campaign.Content()), timeProvider.GetUtcNow());
        await store.SaveChangesAsync(cancellationToken);
        return await reader.ViewAsync(campaign, cancellationToken);
    }

    public async Task<CampaignView> CancelAsync(Caller caller, Guid id, CancellationToken cancellationToken)
    {
        var campaign = await reader.ManagedAsync(caller, id, cancellationToken);
        campaign.Cancel(timeProvider.GetUtcNow());
        await store.SaveChangesAsync(cancellationToken);
        return await reader.ViewAsync(campaign, cancellationToken);
    }
}
