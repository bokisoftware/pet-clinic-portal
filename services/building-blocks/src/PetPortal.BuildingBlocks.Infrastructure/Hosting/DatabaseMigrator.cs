using Microsoft.EntityFrameworkCore;
using PetPortal.BuildingBlocks.Infrastructure.Telemetry;

namespace PetPortal.BuildingBlocks.Infrastructure.Hosting;

public sealed partial class DatabaseMigrator<TDbContext>(
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider,
    ServiceDiagnostics diagnostics,
    ILogger<DatabaseMigrator<TDbContext>> logger) : IHostedService
    where TDbContext : DbContext
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        var backoff = RetryBackoff.Default();
        while (true)
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                var db = scope.ServiceProvider.GetRequiredService<TDbContext>();
                await db.Database.MigrateAsync(cancellationToken);
                LogMigratedFor(diagnostics.SourceName);
                return;
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                var delay = backoff.NextDelay();
                LogMigrationRetryFor(exception, diagnostics.SourceName, delay);
                if (!await Pause.ForAsync(delay, timeProvider, cancellationToken))
                {
                    cancellationToken.ThrowIfCancellationRequested();
                }
            }
        }
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    [LoggerMessage(EventId = 3001, Level = LogLevel.Information, Message = "{Service} database is migrated")]
    private partial void LogMigratedFor(string service);

    [LoggerMessage(EventId = 3002, Level = LogLevel.Warning, Message = "{Service} database is not reachable yet, retrying in {Delay}")]
    private partial void LogMigrationRetryFor(Exception exception, string service, TimeSpan delay);
}
