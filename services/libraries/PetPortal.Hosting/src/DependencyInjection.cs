using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace PetPortal.Hosting;

public static class DependencyInjection
{
    public static IServiceCollection AddServiceDatabase<TDbContext>(
        this IServiceCollection services,
        IConfiguration configuration,
        string connectionStringName,
        ServiceDiagnostics diagnostics)
        where TDbContext : DbContext
    {
        var connectionString = configuration.GetConnectionString(connectionStringName);
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                $"Set ConnectionStrings__{connectionStringName} to the {diagnostics.ServiceName} database connection string.");
        }

        services.TryAddSingleton(diagnostics);
        services.AddDbContext<TDbContext>(options => PostgresDatabase.Configure(options, connectionString));
        services.AddHostedService<DatabaseMigrator<TDbContext>>();
        services.AddHealthChecks().AddCheck<DatabaseHealthCheck<TDbContext>>("database", HealthStatus.Unhealthy);
        return services;
    }
}
