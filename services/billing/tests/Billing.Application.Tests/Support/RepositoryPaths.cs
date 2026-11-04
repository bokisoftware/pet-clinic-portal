namespace Billing.Application.Tests.Support;

internal static class RepositoryPaths
{
    public const string ServiceName = "Billing";

    public static string BillingRootDirectory => Path.GetDirectoryName(FindUpwards(ServiceName + ".slnx"))!;

    public static string ContractEventsDirectory =>
        Path.GetFullPath(Path.Combine(BillingRootDirectory, "..", "..", "contracts", "events"));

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
