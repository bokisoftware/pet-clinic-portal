using Campaigns.Domain.Unsubscribes;

namespace Campaigns.Application.Unsubscribes;

public interface IUnsubscribeRepository
{
    Task<bool> ExistsAsync(Guid userId, Guid clinicId, CancellationToken cancellationToken);

    Task<IReadOnlySet<Guid>> UsersOfClinicAsync(Guid clinicId, CancellationToken cancellationToken);

    void Add(Unsubscribe unsubscribe);
}
