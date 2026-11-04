using System.Diagnostics;
using PetPortal.BuildingBlocks.Infrastructure.Telemetry;

namespace Campaigns.Infrastructure.Telemetry;

public static class CampaignsDiagnostics
{
    public const string SourceName = "Campaigns";

    public const string ServiceName = "campaigns";

    public static ServiceDiagnostics Instance { get; } = new(SourceName, ServiceName);

    public static ActivitySource ActivitySource => Instance.ActivitySource;
}
