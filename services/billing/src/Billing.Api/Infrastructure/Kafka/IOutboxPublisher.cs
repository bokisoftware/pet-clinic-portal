using Billing.Api.Application.Outbox;

namespace Billing.Api.Infrastructure.Kafka;

public interface IOutboxPublisher
{
    Task PublishAsync(OutboxMessage message, CancellationToken cancellationToken);
}
