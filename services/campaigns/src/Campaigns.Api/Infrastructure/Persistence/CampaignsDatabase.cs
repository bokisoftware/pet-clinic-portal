using System.Data.Common;
using System.Diagnostics;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Campaigns.Api.Infrastructure.Persistence;

public static class CampaignsDatabase
{
    public const string ConnectionStringName = "Campaigns";

    public static void Configure(DbContextOptionsBuilder options, string connectionString)
    {
        ArgumentNullException.ThrowIfNull(options);
        options
            .UseNpgsql(WithoutGssEncryptionByDefault(connectionString), npgsql => npgsql
                .MigrationsHistoryTable("__ef_migrations_history")
                .ConfigureDataSource(dataSource => dataSource.ConfigureTracing(tracing => tracing.ConfigureCommandFilter(IsTracedCommand))))
            .UseSnakeCaseNamingConvention();
    }

    public static bool IsTracedCommand(NpgsqlCommand command) => Activity.Current is not null;

    public static string WithoutGssEncryptionByDefault(string connectionString)
    {
        var givenKeys = new DbConnectionStringBuilder { ConnectionString = connectionString }.Keys
            .Cast<string>()
            .Select(key => key.Replace(" ", string.Empty, StringComparison.Ordinal));
        if (givenKeys.Contains("GssEncryptionMode", StringComparer.OrdinalIgnoreCase))
        {
            return connectionString;
        }

        return new NpgsqlConnectionStringBuilder(connectionString) { GssEncryptionMode = GssEncryptionMode.Disable }.ConnectionString;
    }
}
