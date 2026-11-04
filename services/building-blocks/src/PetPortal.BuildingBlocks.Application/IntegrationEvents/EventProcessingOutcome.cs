namespace PetPortal.BuildingBlocks.Application.IntegrationEvents;

public enum EventProcessingOutcome
{
    Applied,
    Duplicate,
    Skipped,
    Stale,
}
