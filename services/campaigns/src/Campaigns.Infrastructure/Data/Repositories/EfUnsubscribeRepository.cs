using Campaigns.Core.Entities;
using Campaigns.Core.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Campaigns.Infrastructure.Data.Repositories;

internal sealed class EfUnsubscribeRepository(CampaignsDbContext db) : IUnsubscribeRepository
{
    public Task<bool> ExistsAsync(Guid userId, Guid clinicId, CancellationToken cancellationToken) =>
        db.Unsubscribes.AnyAsync(unsubscribe => unsubscribe.UserId == userId && unsubscribe.ClinicId == clinicId, cancellationToken);

    public async Task<IReadOnlySet<Guid>> UsersOfClinicAsync(Guid clinicId, CancellationToken cancellationToken) =>
        (await db.Unsubscribes
            .Where(unsubscribe => unsubscribe.ClinicId == clinicId)
            .Select(unsubscribe => unsubscribe.UserId)
            .ToListAsync(cancellationToken)).ToHashSet();

    public void Add(Unsubscribe unsubscribe) => db.Unsubscribes.Add(unsubscribe);
}
