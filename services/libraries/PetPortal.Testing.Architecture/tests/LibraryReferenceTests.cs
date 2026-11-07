using System.Reflection;
using System.Xml.Linq;
using PetPortal.Hosting.AspNetCore.Health;
using PetPortal.Messaging.Kafka;
using PetPortal.Testing.Integration;

namespace PetPortal.Testing.Architecture.Tests;

public sealed class LibraryReferenceTests
{
    private const string MessagingAbstractions = "PetPortal.Messaging.Abstractions";
    private const string MessagingKafka = "PetPortal.Messaging.Kafka";
    private const string Hosting = "PetPortal.Hosting";
    private const string HostingAspNetCore = "PetPortal.Hosting.AspNetCore";
    private const string TestingArchitecture = "PetPortal.Testing.Architecture";
    private const string TestingIntegration = "PetPortal.Testing.Integration";

    private static readonly string Root = SourceTree.RootOf("Libraries.slnx");

    private static readonly Dictionary<string, string[]> AllowedReferences = new(StringComparer.Ordinal)
    {
        [MessagingAbstractions] = [],
        [Hosting] = [],
        [MessagingKafka] = [Hosting, MessagingAbstractions],
        [HostingAspNetCore] = [Hosting],
        [TestingArchitecture] = [],
        [TestingIntegration] = [MessagingAbstractions],
    };

    public static TheoryData<string> Libraries => new(AllowedReferences.Keys);

    public static TheoryData<string> TestedLibraries => new(AllowedReferences.Keys.Where(library => library != TestingArchitecture));

    [Fact]
    public void The_libraries_are_the_listed_ones() =>
        Directory.EnumerateDirectories(Root)
            .Select(Path.GetFileName)
            .OfType<string>()
            .Where(name => File.Exists(SourceProject(name)))
            .Order(StringComparer.Ordinal)
            .ShouldBe(AllowedReferences.Keys.Order(StringComparer.Ordinal));

    [Theory]
    [MemberData(nameof(Libraries))]
    public void A_library_references_only_the_libraries_below_it(string library) =>
        References(SourceProject(library)).ShouldBe(AllowedReferences[library].Order(StringComparer.Ordinal));

    [Theory]
    [MemberData(nameof(TestedLibraries))]
    public void A_library_test_project_references_only_its_library(string library) =>
        References(TestProject(library)).ShouldBe([library]);

    [Fact]
    public void The_messaging_abstractions_take_no_packages() =>
        Items(SourceProject(MessagingAbstractions), "PackageReference").ShouldBeEmpty();

    [Fact]
    public void No_library_test_needs_containers() =>
        AllowedReferences.Keys
            .Select(TestProject)
            .Where(File.Exists)
            .SelectMany(project => Items(project, "PackageReference"))
            .ShouldNotContain(package => package.StartsWith("Testcontainers", StringComparison.Ordinal));

    [Theory]
    [MemberData(nameof(Libraries))]
    public void A_library_knows_no_service(string library) =>
        Load(library).GetReferencedAssemblies()
            .Select(name => name.Name ?? string.Empty)
            .ShouldNotContain(name => name.StartsWith("Billing.", StringComparison.Ordinal) || name.StartsWith("Campaigns.", StringComparison.Ordinal));

    [Fact]
    public void The_messaging_abstractions_use_nothing_but_the_runtime() =>
        Load(MessagingAbstractions).GetReferencedAssemblies()
            .Select(name => name.Name ?? string.Empty)
            .Where(name => !name.StartsWith("System", StringComparison.Ordinal) && name != "netstandard")
            .ShouldBeEmpty();

    private static string SourceProject(string library) => Path.Combine(Root, library, "src", library + ".csproj");

    private static string TestProject(string library) => Path.Combine(Root, library, "tests", library + ".Tests.csproj");

    private static IEnumerable<string> Items(string project, string itemName) =>
        XDocument.Load(project)
            .Descendants(itemName)
            .Select(item => item.Attribute("Include")?.Value)
            .OfType<string>();

    private static List<string> References(string project) =>
        Items(project, "ProjectReference")
            .Select(include => Path.GetFileNameWithoutExtension(include.Replace('\\', '/')))
            .Order(StringComparer.Ordinal)
            .ToList();

    private static Assembly Load(string name)
    {
        _ = typeof(HealthProbe);
        _ = typeof(DependencyInjection);
        _ = typeof(CodeRuleTests);
        _ = typeof(Eventually);
        return Assembly.Load(name);
    }
}
