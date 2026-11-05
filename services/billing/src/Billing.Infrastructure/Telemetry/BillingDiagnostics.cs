using System.Diagnostics;
using PetPortal.Hosting.Telemetry;

namespace Billing.Infrastructure.Telemetry;

public static class BillingDiagnostics
{
    public const string SourceName = "Billing";

    public const string ServiceName = "billing";

    public static ServiceDiagnostics Instance { get; } = new(SourceName, ServiceName);

    public static ActivitySource ActivitySource => Instance.ActivitySource;
}
