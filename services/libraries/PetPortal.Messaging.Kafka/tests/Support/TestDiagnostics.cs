using PetPortal.Hosting;

namespace PetPortal.Messaging.Kafka.Tests.Support;

internal static class TestDiagnostics
{
    public static ServiceDiagnostics Instance { get; } = new("PetPortal.Tests", "tests");
}
