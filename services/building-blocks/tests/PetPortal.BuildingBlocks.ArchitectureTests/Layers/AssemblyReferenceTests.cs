using System.Reflection;
using PetPortal.BuildingBlocks.Api.Health;

namespace PetPortal.BuildingBlocks.ArchitectureTests.Layers;

public sealed class AssemblyReferenceTests
{
    public static TheoryData<string> BuildingBlocks => new()
    {
        "PetPortal.BuildingBlocks.Application",
        "PetPortal.BuildingBlocks.Infrastructure",
        "PetPortal.BuildingBlocks.Api",
    };

    [Theory]
    [MemberData(nameof(BuildingBlocks))]
    public void Building_blocks_know_no_service(string assembly) =>
        Load(assembly).GetReferencedAssemblies()
            .Select(name => name.Name ?? string.Empty)
            .ShouldNotContain(name => name.StartsWith("Billing.", StringComparison.Ordinal) || name.StartsWith("Campaigns.", StringComparison.Ordinal));

    [Fact]
    public void The_application_building_block_uses_nothing_but_the_runtime() =>
        Load("PetPortal.BuildingBlocks.Application").GetReferencedAssemblies()
            .Select(name => name.Name ?? string.Empty)
            .Where(name => !name.StartsWith("System", StringComparison.Ordinal) && name != "netstandard")
            .ShouldBeEmpty();

    private static Assembly Load(string name)
    {
        _ = typeof(HealthProbe);
        return Assembly.Load(name);
    }
}
