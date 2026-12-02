using Campaigns.Core.Entities;

namespace Campaigns.Core.Interfaces;

public interface IUnsubscribeRepository
{
    Task<bool> ExistsAsync(Guid userId, Guid clinicId, CancellationToken cancellationToken);

    Task<IReadOnlySet<Guid>> UsersOfClinicAsync(Guid clinicId, CancellationToken cancellationToken);

    void Add(Unsubscribe unsubscribe);
}
