using PetPortal.BuildingBlocks.Testing.Architecture;

namespace PetPortal.BuildingBlocks.ArchitectureTests.Layers;

public sealed class ProjectReferenceTests
{
    private const string Prefix = "PetPortal.BuildingBlocks";
    private const string Application = Prefix + ".Application";
    private const string Infrastructure = Prefix + ".Infrastructure";
    private const string Api = Prefix + ".Api";
    private const string ArchitectureTests = Prefix + ".ArchitectureTests";
    private const string Testing = Prefix + ".Testing";

    private static readonly ProjectFile Projects = new(SourceTree.RootOf("BuildingBlocks.slnx"));

    private static readonly Dictionary<string, string[]> AllowedReferences = new(StringComparer.Ordinal)
    {
        [Application] = [],
        [Infrastructure] = [Application],
        [Api] = [Infrastructure],
    };

    public static TheoryData<string> SourceProjects => new(AllowedReferences.Keys);

    public static TheoryData<string> UnitTestProjects =>
        new(Projects.ProjectsIn("tests").Where(project => project is not ArchitectureTests and not Testing));

    [Fact]
    public void The_building_blocks_are_the_three_layer_projects() =>
        Projects.ProjectsIn("src").ShouldBe(AllowedReferences.Keys.Order(StringComparer.Ordinal).ToList());

    [Theory]
    [MemberData(nameof(SourceProjects))]
    public void Building_blocks_reference_only_the_layer_below(string project) =>
        Projects.ProjectReferences("src", project).ShouldBe(AllowedReferences[project].Order(StringComparer.Ordinal).ToList());

    [Fact]
    public void The_application_building_block_takes_no_packages() =>
        Projects.PackageReferences("src", Application).ShouldBeEmpty();

    [Theory]
    [MemberData(nameof(UnitTestProjects))]
    public void Unit_test_projects_reference_only_the_project_they_test(string testProject)
    {
        testProject.ShouldEndWith(".Tests");
        var tested = testProject[..^".Tests".Length];

        AllowedReferences.ShouldContainKey(tested);
        Projects.ProjectReferences("tests", testProject).ShouldBe([tested]);
    }

    [Fact]
    public void No_building_block_test_needs_containers() =>
        Projects.ProjectsIn("tests")
            .SelectMany(project => Projects.PackageReferences("tests", project))
            .ShouldNotContain(package => package.StartsWith("Testcontainers", StringComparison.Ordinal));
}
