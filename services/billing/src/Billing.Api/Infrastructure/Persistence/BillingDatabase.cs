using System.Data.Common;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Billing.Api.Infrastructure.Persistence;

public static class BillingDatabase
{
    public const string ConnectionStringName = "Billing";

    public static void Configure(DbContextOptionsBuilder options, string connectionString)
    {
        ArgumentNullException.ThrowIfNull(options);
        options
            .UseNpgsql(WithoutGssEncryptionByDefault(connectionString), npgsql => npgsql.MigrationsHistoryTable("__ef_migrations_history"))
            .UseSnakeCaseNamingConvention();
    }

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
