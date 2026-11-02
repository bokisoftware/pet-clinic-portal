using Campaigns.Api.Application.Outbox;

namespace Campaigns.Api.Infrastructure.Kafka;

public interface IOutboxPublisher
{
    Task PublishAsync(OutboxMessage message, CancellationToken cancellationToken);
}
