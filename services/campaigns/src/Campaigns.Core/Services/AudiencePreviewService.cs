using Campaigns.Core.Dtos;
using Campaigns.Core.Interfaces;
using Campaigns.Core.Models;
using AudienceFilter = Campaigns.Core.Entities.AudienceFilter;

namespace Campaigns.Core.Services;

public sealed class AudiencePreviewService(CampaignReader reader, CampaignAccess access, IPortalDirectory directory)
{
    public const int SampleSize = 5;

    public async Task<AudiencePreview> OfCampaignAsync(Caller caller, Guid id, CancellationToken cancellationToken)
    {
        var campaign = await reader.ManagedAsync(caller, id, cancellationToken);
        return PreviewOf(await directory.ResolveAudienceAsync(campaign.ClinicId, campaign.Audience, cancellationToken));
    }

    public async Task<AudiencePreview> OfFilterAsync(Caller caller, Guid? clinicId, AudienceFilter? audience, CancellationToken cancellationToken)
    {
        var clinic = await access.ClinicForNewCampaignAsync(caller, clinicId, cancellationToken);
        var filter = (audience ?? AudienceFilter.Everyone).Normalized();
        return PreviewOf(await directory.ResolveAudienceAsync(clinic, filter, cancellationToken));
    }

    private static AudiencePreview PreviewOf(AudienceResult audience) =>
        new(
            audience.Recipients.Count,
            audience.Recipients.Take(SampleSize).Select(recipient => new AudienceSample(recipient.DisplayName, recipient.Email)).ToList());
}
