using System.Reflection;

namespace PetPortal.Testing.Architecture;

public abstract class ServiceLayerTests(string serviceName)
{
    public const string MessagingAbstractions = "PetPortal.Messaging.Abstractions";
    public const string MessagingKafka = "PetPortal.Messaging.Kafka";
    public const string Hosting = "PetPortal.Hosting";
    public const string HostingAspNetCore = "PetPortal.Hosting.AspNetCore";

    private readonly ProjectFile _projects = new(SourceTree.RootOf(serviceName + ".slnx"));

    private string Domain => serviceName + ".Domain";

    private string Contracts => serviceName + ".Contracts";

    private string Application => serviceName + ".Application";

    private string Infrastructure => serviceName + ".Infrastructure";

    private string Api => serviceName + ".Api";

    private string IntegrationTests => Api + ".IntegrationTests";

    private string ArchitectureTests => serviceName + ".ArchitectureTests";

    private Dictionary<string, string[]> AllowedReferences => new(StringComparer.Ordinal)
    {
        [Domain] = [],
        [Contracts] = [],
        [Application] = [Contracts, Domain, MessagingAbstractions],
        [Infrastructure] = [Application, Hosting, MessagingKafka],
        [Api] = [Application, Contracts, HostingAspNetCore, Infrastructure],
    };

    [Fact]
    public void The_service_has_exactly_the_five_layer_projects() =>
        _projects.ProjectsIn("src").ShouldBe(AllowedReferences.Keys.Order(StringComparer.Ordinal).ToList());

    [Fact]
    public void Source_projects_reference_only_the_layers_the_rule_allows()
    {
        foreach (var (project, allowed) in AllowedReferences)
        {
            _projects.ProjectReferences("src", project).ShouldBe(allowed.Order(StringComparer.Ordinal).ToList(), project);
        }
    }

    [Fact]
    public void Domain_and_contracts_take_no_packages()
    {
        _projects.PackageReferences("src", Domain).ShouldBeEmpty();
        _projects.PackageReferences("src", Contracts).ShouldBeEmpty();
    }

    [Fact]
    public void Unit_test_projects_reference_only_the_project_they_test()
    {
        var unitTestProjects = _projects.ProjectsIn("tests").Where(project => project != IntegrationTests && project != ArchitectureTests).ToList();

        unitTestProjects.ShouldNotBeEmpty();
        foreach (var testProject in unitTestProjects)
        {
            testProject.ShouldEndWith(".Tests");
            var tested = testProject[..^".Tests".Length];
            AllowedReferences.ShouldContainKey(tested);
            _projects.ProjectReferences("tests", testProject).ShouldBe([tested], testProject);
        }
    }

    [Fact]
    public void Only_the_integration_tests_use_containers() =>
        _projects.ProjectsIn("tests")
            .Where(project => _projects.PackageReferences("tests", project).Any(package => package.StartsWith("Testcontainers", StringComparison.Ordinal)))
            .ShouldBe([IntegrationTests]);

    [Fact]
    public void Compiled_layers_do_not_depend_on_outer_layers()
    {
        var forbidden = new Dictionary<string, string[]>
        {
            [Domain] = [Contracts, Application, Infrastructure, Api],
            [Contracts] = [Domain, Application, Infrastructure, Api],
            [Application] = [Infrastructure, Api],
            [Infrastructure] = [Api],
        };

        foreach (var (assembly, outer) in forbidden)
        {
            ReferencedAssemblies(assembly).Intersect(outer).ShouldBeEmpty(assembly);
        }
    }

    [Fact]
    public void Domain_uses_nothing_but_the_runtime() =>
        ReferencedAssemblies(Domain)
            .Where(name => !name.StartsWith("System", StringComparison.Ordinal) && name != "netstandard")
            .ShouldBeEmpty();

    private static List<string> ReferencedAssemblies(string assembly) =>
        Assembly.Load(assembly).GetReferencedAssemblies().Select(name => name.Name ?? string.Empty).ToList();
}
