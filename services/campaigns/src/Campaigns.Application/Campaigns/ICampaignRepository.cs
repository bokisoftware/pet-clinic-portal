using Campaigns.Domain.Campaigns;

namespace Campaigns.Application.Campaigns;

public interface ICampaignRepository
{
    Task<Campaign?> FindAsync(Guid campaignId, CancellationToken cancellationToken);

    Task<IReadOnlyList<Campaign>> ListAsync(Guid? clinicId, CampaignStatus? status, int limit, CancellationToken cancellationToken);

    Task<IReadOnlyList<Campaign>> ListScheduledDueAsync(DateTimeOffset now, CancellationToken cancellationToken);

    Task<IReadOnlyList<Campaign>> ListSendingAsync(CancellationToken cancellationToken);

    Task<int> CountForDemoSessionAsync(
        string demoSession,
        Guid exceptCampaignId,
        IReadOnlyCollection<CampaignStatus> statuses,
        CancellationToken cancellationToken);

    Task<bool> AnyForClinicAsync(Guid clinicId, CancellationToken cancellationToken);

    void Add(Campaign campaign);
}
