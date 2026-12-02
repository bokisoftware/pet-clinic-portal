using System.Diagnostics;
using PetPortal.Hosting;

namespace Billing.Infrastructure;

public static class BillingDiagnostics
{
    public const string SourceName = "Billing";

    public const string ServiceName = "billing";

    public static ServiceDiagnostics Instance { get; } = new(SourceName, ServiceName);

    public static ActivitySource ActivitySource => Instance.ActivitySource;
}
