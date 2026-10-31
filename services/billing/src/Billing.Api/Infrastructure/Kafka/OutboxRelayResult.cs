namespace Billing.Api.Infrastructure.Kafka;

public sealed record OutboxRelayResult(int Published, bool Failed);
