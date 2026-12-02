using Campaigns.Core.Entities;

namespace Campaigns.Core.Interfaces;

public interface IDeliveryEventRepository
{
    Task<bool> HasOpenedAsync(Guid deliveryId, CancellationToken cancellationToken);

    void Add(DeliveryEvent deliveryEvent);
}
