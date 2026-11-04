using Campaigns.Domain.Deliveries;

namespace Campaigns.Application.Deliveries;

public interface IDeliveryEventRepository
{
    Task<bool> HasOpenedAsync(Guid deliveryId, CancellationToken cancellationToken);

    void Add(DeliveryEvent deliveryEvent);
}
