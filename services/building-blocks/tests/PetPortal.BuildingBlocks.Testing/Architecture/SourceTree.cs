namespace PetPortal.BuildingBlocks.Testing.Architecture;

public static class SourceTree
{
    public static string RootOf(string solutionFileName)
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory is not null; directory = directory.Parent)
        {
            if (File.Exists(Path.Combine(directory.FullName, solutionFileName)))
            {
                return directory.FullName;
            }
        }

        throw new FileNotFoundException($"Could not find {solutionFileName} above {AppContext.BaseDirectory}.");
    }

    public static IReadOnlyList<string> CSharpFiles(string root, string folder, bool includeMigrations = true) =>
        Directory.EnumerateFiles(Path.Combine(root, folder), "*.cs", SearchOption.AllDirectories)
            .Where(file =>
            {
                var segments = file.Split(Path.DirectorySeparatorChar);
                return !segments.Contains("bin") && !segments.Contains("obj") && (includeMigrations || !segments.Contains("Migrations"));
            })
            .ToList();
}
