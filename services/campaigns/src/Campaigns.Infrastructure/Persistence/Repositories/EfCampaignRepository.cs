using Campaigns.Application.Campaigns;
using Campaigns.Domain.Campaigns;
using Microsoft.EntityFrameworkCore;

namespace Campaigns.Infrastructure.Persistence.Repositories;

internal sealed class EfCampaignRepository(CampaignsDbContext db) : ICampaignRepository
{
    public Task<Campaign?> FindAsync(Guid campaignId, CancellationToken cancellationToken) =>
        db.Campaigns.FirstOrDefaultAsync(campaign => campaign.Id == campaignId, cancellationToken);

    public async Task<IReadOnlyList<Campaign>> ListAsync(Guid? clinicId, CampaignStatus? status, int limit, CancellationToken cancellationToken)
    {
        var query = db.Campaigns.AsNoTracking();
        if (clinicId is { } clinic)
        {
            query = query.Where(campaign => campaign.ClinicId == clinic);
        }

        if (status is { } wanted)
        {
            query = query.Where(campaign => campaign.Status == wanted);
        }

        return await query
            .OrderByDescending(campaign => campaign.CreatedAt)
            .ThenByDescending(campaign => campaign.Id)
            .Take(limit)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Campaign>> ListScheduledDueAsync(DateTimeOffset now, CancellationToken cancellationToken) =>
        await db.Campaigns
            .Where(campaign => campaign.Status == CampaignStatus.Scheduled && campaign.ScheduledAt <= now)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<Campaign>> ListSendingAsync(CancellationToken cancellationToken) =>
        await db.Campaigns
            .Where(campaign => campaign.Status == CampaignStatus.Sending)
            .OrderBy(campaign => campaign.UpdatedAt)
            .ToListAsync(cancellationToken);

    public Task<int> CountForDemoSessionAsync(
        string demoSession,
        Guid exceptCampaignId,
        IReadOnlyCollection<CampaignStatus> statuses,
        CancellationToken cancellationToken) =>
        db.Campaigns.CountAsync(
            campaign => campaign.DemoSession == demoSession && campaign.Id != exceptCampaignId && statuses.Contains(campaign.Status),
            cancellationToken);

    public Task<bool> AnyForClinicAsync(Guid clinicId, CancellationToken cancellationToken) =>
        db.Campaigns.AnyAsync(campaign => campaign.ClinicId == clinicId, cancellationToken);

    public void Add(Campaign campaign) => db.Campaigns.Add(campaign);
}
