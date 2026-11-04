using PetPortal.BuildingBlocks.Infrastructure.Telemetry;
namespace PetPortal.BuildingBlocks.Api.Tests.Support;

internal static class TestService
{
    public static ServiceDiagnostics Diagnostics { get; } = new("PetPortal.Tests", "tests");
}
