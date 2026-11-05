namespace PetPortal.Messaging.Abstractions.IntegrationEvents;

public sealed record ProcessedEvent(Guid EventId, string EventType, DateTimeOffset ProcessedAt);
