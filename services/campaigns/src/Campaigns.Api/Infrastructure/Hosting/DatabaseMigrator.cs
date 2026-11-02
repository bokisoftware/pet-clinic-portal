using Campaigns.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Campaigns.Api.Infrastructure.Hosting;

public sealed partial class DatabaseMigrator(
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider,
    ILogger<DatabaseMigrator> logger) : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        var backoff = RetryBackoff.Default();
        while (true)
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                var db = scope.ServiceProvider.GetRequiredService<CampaignsDbContext>();
                await db.Database.MigrateAsync(cancellationToken);
                LogMigrated();
                return;
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                var delay = backoff.NextDelay();
                LogMigrationRetry(exception, delay);
                if (!await Pause.ForAsync(delay, timeProvider, cancellationToken))
                {
                    cancellationToken.ThrowIfCancellationRequested();
                }
            }
        }
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    [LoggerMessage(EventId = 3001, Level = LogLevel.Information, Message = "Campaigns database is migrated")]
    private partial void LogMigrated();

    [LoggerMessage(EventId = 3002, Level = LogLevel.Warning, Message = "Campaigns database is not reachable yet, retrying in {Delay}")]
    private partial void LogMigrationRetry(Exception exception, TimeSpan delay);
}
