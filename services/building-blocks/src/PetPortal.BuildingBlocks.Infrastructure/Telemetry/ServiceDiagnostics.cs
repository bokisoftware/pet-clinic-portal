using System.Diagnostics;

namespace PetPortal.BuildingBlocks.Infrastructure.Telemetry;

public sealed class ServiceDiagnostics(string sourceName, string serviceName)
{
    public string SourceName { get; } = sourceName;

    public string ServiceName { get; } = serviceName;

    public ActivitySource ActivitySource { get; } = new(sourceName);

    public string OutboxBacklogInstrument => ServiceName + ".outbox.backlog";
}
