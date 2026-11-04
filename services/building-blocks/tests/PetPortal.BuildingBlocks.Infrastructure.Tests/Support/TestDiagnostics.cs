using PetPortal.BuildingBlocks.Infrastructure.Telemetry;
namespace PetPortal.BuildingBlocks.Infrastructure.Tests.Support;

internal static class TestDiagnostics
{
    public static ServiceDiagnostics Instance { get; } = new("PetPortal.Tests", "tests");
}
