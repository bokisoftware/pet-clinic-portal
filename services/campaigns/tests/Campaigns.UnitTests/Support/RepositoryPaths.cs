namespace Campaigns.UnitTests.Support;

internal static class RepositoryPaths
{
    public static string CampaignsRootDirectory => Path.GetDirectoryName(FindUpwards("Campaigns.sln"))!;

    public static string ContractEventsDirectory =>
        Path.GetFullPath(Path.Combine(CampaignsRootDirectory, "..", "..", "contracts", "events"));

    private static string FindUpwards(string fileName)
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory is not null; directory = directory.Parent)
        {
            var candidate = Path.Combine(directory.FullName, fileName);
            if (File.Exists(candidate))
            {
                return candidate;
            }
        }

        throw new FileNotFoundException($"Could not find {fileName} above {AppContext.BaseDirectory}.");
    }
}
