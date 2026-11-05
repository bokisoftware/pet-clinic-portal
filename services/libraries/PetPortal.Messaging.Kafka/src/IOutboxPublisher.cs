using PetPortal.Messaging.Abstractions.Outbox;

namespace PetPortal.Messaging.Kafka;

public interface IOutboxPublisher
{
    Task PublishAsync(OutboxMessage message, CancellationToken cancellationToken);
}
