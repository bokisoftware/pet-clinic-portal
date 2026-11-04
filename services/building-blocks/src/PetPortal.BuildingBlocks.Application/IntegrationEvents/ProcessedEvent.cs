namespace PetPortal.BuildingBlocks.Application.IntegrationEvents;

public sealed record ProcessedEvent(Guid EventId, string EventType, DateTimeOffset ProcessedAt);
