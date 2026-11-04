using PetPortal.BuildingBlocks.Application.Outbox;

namespace PetPortal.BuildingBlocks.Infrastructure.Messaging;

public interface IOutboxPublisher
{
    Task PublishAsync(OutboxMessage message, CancellationToken cancellationToken);
}
