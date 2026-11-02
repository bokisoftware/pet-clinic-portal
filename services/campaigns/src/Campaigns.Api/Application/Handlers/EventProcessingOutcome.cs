namespace Campaigns.Api.Application.Handlers;

public enum EventProcessingOutcome
{
    Applied,
    Duplicate,
    Skipped,
    Stale,
}
