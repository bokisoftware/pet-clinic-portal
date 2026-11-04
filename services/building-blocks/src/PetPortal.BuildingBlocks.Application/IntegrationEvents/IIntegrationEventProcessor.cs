namespace PetPortal.BuildingBlocks.Application.IntegrationEvents;

public interface IIntegrationEventProcessor
{
    Task<EventProcessingOutcome> ProcessAsync(CloudEventEnvelope envelope, CancellationToken cancellationToken);
}
