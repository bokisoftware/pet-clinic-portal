using Billing.Core.Models;
using Billing.Core.Services;
using Microsoft.Extensions.Options;

namespace Billing.Infrastructure;

public sealed partial class InvoiceSchedulerWorker(
    IServiceScopeFactory scopeFactory,
    IOptions<BillingOptions> options,
    TimeProvider timeProvider,
    ILogger<InvoiceSchedulerWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var interval = TimeSpan.FromSeconds(Math.Max(1, options.Value.SchedulerIntervalSeconds));
        using var timer = new PeriodicTimer(interval, timeProvider);
        do
        {
            await RunOnceAsync(stoppingToken);
        }
        while (await WaitForNextTickAsync(timer, stoppingToken));
    }

    private static async Task<bool> WaitForNextTickAsync(PeriodicTimer timer, CancellationToken stoppingToken)
    {
        try
        {
            return await timer.WaitForNextTickAsync(stoppingToken);
        }
        catch (OperationCanceledException)
        {
            return false;
        }
    }

    private async Task RunOnceAsync(CancellationToken stoppingToken)
    {
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            var scheduler = scope.ServiceProvider.GetRequiredService<InvoiceScheduler>();
            await scheduler.RunUntilIdleAsync(stoppingToken);
        }
        catch (Exception exception) when (exception is not OperationCanceledException || !stoppingToken.IsCancellationRequested)
        {
            LogSchedulerFailed(exception);
        }
    }

    [LoggerMessage(EventId = 4001, Level = LogLevel.Warning, Message = "Invoice scheduler run failed")]
    private partial void LogSchedulerFailed(Exception exception);
}
