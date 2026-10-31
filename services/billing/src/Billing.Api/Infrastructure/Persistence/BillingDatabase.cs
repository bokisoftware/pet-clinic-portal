using Microsoft.EntityFrameworkCore;

namespace Billing.Api.Infrastructure.Persistence;

public static class BillingDatabase
{
    public const string ConnectionStringName = "Billing";

    public static void Configure(DbContextOptionsBuilder options, string connectionString)
    {
        ArgumentNullException.ThrowIfNull(options);
        options
            .UseNpgsql(connectionString, npgsql => npgsql.MigrationsHistoryTable("__ef_migrations_history"))
            .UseSnakeCaseNamingConvention();
    }
}
