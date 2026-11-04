using Campaigns.Application.Campaigns;
using Campaigns.Application.Deliveries;
using Campaigns.Application.Outbox;
using Campaigns.Application.Unsubscribes;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;

namespace Campaigns.Application.Persistence;

public interface ICampaignStore
{
    ICampaignRepository Campaigns { get; }

    IDeliveryRepository Deliveries { get; }

    IDeliveryEventRepository DeliveryEvents { get; }

    IUnsubscribeRepository Unsubscribes { get; }

    IOutboxRepository Outbox { get; }

    IProcessedEventLog ProcessedEvents { get; }

    Task SaveChangesAsync(CancellationToken cancellationToken);

    Task<bool> TryAcquireSessionLockAsync(string name, CancellationToken cancellationToken);

    Task ReleaseSessionLockAsync(string name);
}
