using System.Xml.Linq;

namespace PetPortal.BuildingBlocks.Testing.Architecture;

public sealed class ProjectFile(string root)
{
    public string PathOf(string folder, string project) => Path.Combine(root, folder, project, project + ".csproj");

    public IReadOnlyList<string> ProjectReferences(string folder, string project) =>
        Items(folder, project, "ProjectReference")
            .Select(include => Path.GetFileNameWithoutExtension(include.Replace('\\', '/')))
            .Order(StringComparer.Ordinal)
            .ToList();

    public IReadOnlyList<string> PackageReferences(string folder, string project) =>
        Items(folder, project, "PackageReference").ToList();

    public IReadOnlyList<string> ProjectsIn(string folder) =>
        Directory.EnumerateDirectories(Path.Combine(root, folder))
            .Select(Path.GetFileName)
            .OfType<string>()
            .Where(name => File.Exists(PathOf(folder, name)))
            .Order(StringComparer.Ordinal)
            .ToList();

    private IEnumerable<string> Items(string folder, string project, string itemName) =>
        XDocument.Load(PathOf(folder, project))
            .Descendants(itemName)
            .Select(item => item.Attribute("Include")?.Value)
            .OfType<string>();
}
