using PetPortal.Messaging.Abstractions.Outbox;

namespace Campaigns.Core.Interfaces;

public interface IOutboxRepository
{
    void Add(OutboxMessage message);
}
