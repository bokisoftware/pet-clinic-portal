using Campaigns.Domain.Deliveries;

namespace Campaigns.Application.Deliveries;

public interface IDeliveryRepository
{
    Task<IReadOnlyList<Delivery>> ListForCampaignAsync(Guid campaignId, CancellationToken cancellationToken);

    Task<Delivery?> FindByTokenAsync(string token, CancellationToken cancellationToken);

    Task<Delivery?> FindForUserAsync(Guid deliveryId, Guid userId, CancellationToken cancellationToken);

    Task<Delivery?> FindInAppForUserAsync(Guid deliveryId, Guid userId, CancellationToken cancellationToken);

    void Add(Delivery delivery);

    void AddRange(IEnumerable<Delivery> deliveries);
}
