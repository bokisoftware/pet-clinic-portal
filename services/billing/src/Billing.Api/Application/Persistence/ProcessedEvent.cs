namespace Billing.Api.Application.Persistence;

public sealed record ProcessedEvent(Guid EventId, string EventType, DateTimeOffset ProcessedAt);
