using PetPortal.Messaging.Abstractions.IntegrationEvents;

namespace Campaigns.Core.Interfaces;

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
