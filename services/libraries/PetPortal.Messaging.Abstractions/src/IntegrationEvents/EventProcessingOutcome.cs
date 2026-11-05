namespace PetPortal.Messaging.Abstractions.IntegrationEvents;

public enum EventProcessingOutcome
{
    Applied,
    Duplicate,
    Skipped,
    Stale,
}
