using PetPortal.Hosting.Telemetry;

namespace PetPortal.Hosting.AspNetCore.Tests.Support;

internal static class TestService
{
    public static ServiceDiagnostics Diagnostics { get; } = new("PetPortal.Tests", "tests");
}
