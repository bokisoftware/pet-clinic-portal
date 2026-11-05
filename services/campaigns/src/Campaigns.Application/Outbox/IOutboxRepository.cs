using PetPortal.Messaging.Abstractions.Outbox;

namespace Campaigns.Application.Outbox;

public interface IOutboxRepository
{
    void Add(OutboxMessage message);
}
