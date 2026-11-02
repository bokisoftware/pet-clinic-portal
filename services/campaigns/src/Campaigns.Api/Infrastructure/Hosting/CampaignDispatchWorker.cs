using Campaigns.Api.Application;
using Campaigns.Api.Application.Campaigns;
using Microsoft.Extensions.Options;

namespace Campaigns.Api.Infrastructure.Hosting;

public sealed partial class CampaignDispatchWorker(
    IServiceScopeFactory scopeFactory,
    DispatchSignal signal,
    IOptions<CampaignsOptions> options,
    ILogger<CampaignDispatchWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var interval = TimeSpan.FromSeconds(options.Value.DispatchIntervalSeconds);
        while (!stoppingToken.IsCancellationRequested)
        {
            await RunOnceAsync(stoppingToken);
            try
            {
                await signal.WaitAsync(interval, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                return;
            }
        }
    }

    private async Task RunOnceAsync(CancellationToken stoppingToken)
    {
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<CampaignDispatcher>().RunOnceAsync(stoppingToken);
        }
        catch (Exception exception) when (exception is not OperationCanceledException || !stoppingToken.IsCancellationRequested)
        {
            LogDispatchFailed(exception);
        }
    }

    [LoggerMessage(EventId = 4001, Level = LogLevel.Warning, Message = "Campaign dispatch failed, retrying on the next run")]
    private partial void LogDispatchFailed(Exception exception);
}
