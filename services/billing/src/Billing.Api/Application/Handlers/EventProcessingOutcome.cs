namespace Billing.Api.Application.Handlers;

public enum EventProcessingOutcome
{
    Applied,
    Duplicate,
    Skipped,
}
