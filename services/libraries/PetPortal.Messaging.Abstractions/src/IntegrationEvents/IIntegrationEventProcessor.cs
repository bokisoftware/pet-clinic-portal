namespace PetPortal.Messaging.Abstractions.IntegrationEvents;

public interface IIntegrationEventProcessor
{
    Task<EventProcessingOutcome> ProcessAsync(CloudEventEnvelope envelope, CancellationToken cancellationToken);
}
