using Campaigns.Api.Infrastructure.Hosting;
using Campaigns.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Campaigns.Api.Infrastructure.Kafka;

public sealed partial class OutboxRelayWorker(
    IServiceScopeFactory scopeFactory,
    IOutboxPublisher publisher,
    KafkaTopicProvisioner topicProvisioner,
    IOptions<KafkaOptions> options,
    TimeProvider timeProvider,
    ILogger<OutboxRelayWorker> logger) : BackgroundService
{
    public const string RelayLockName = "petportal.campaigns.outbox.relay";

    private readonly KafkaOptions _options = options.Value;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!await EnsureTopicAsync(stoppingToken))
        {
            return;
        }

        var backoff = RetryBackoff.Default();
        var idleDelay = TimeSpan.FromMilliseconds(_options.OutboxPollMilliseconds);
        while (!stoppingToken.IsCancellationRequested)
        {
            TimeSpan delay;
            try
            {
                delay = DelayAfter(await RelayBatchAsync(stoppingToken), backoff, idleDelay);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }
            catch (Exception exception)
            {
                delay = backoff.NextDelay();
                LogRelayFailed(exception, delay);
            }

            if (delay > TimeSpan.Zero && !await Pause.ForAsync(delay, timeProvider, stoppingToken))
            {
                return;
            }
        }
    }

    public async Task<OutboxRelayResult> RelayBatchAsync(CancellationToken cancellationToken)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<CampaignsDbContext>();
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        if (!await TryLockRelayAsync(db, cancellationToken))
        {
            return OutboxRelayResult.Locked;
        }

        var pending = await db.OutboxMessages
            .Where(message => message.PublishedAt == null && message.DeadAt == null)
            .OrderBy(message => message.Sequence)
            .Take(_options.OutboxBatchSize)
            .ToListAsync(cancellationToken);

        var published = 0;
        var failed = false;
        foreach (var message in pending)
        {
            try
            {
                await publisher.PublishAsync(message, cancellationToken);
                message.MarkPublished(timeProvider.GetUtcNow());
                published++;
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                message.RecordFailure(exception.Message, timeProvider.GetUtcNow(), KafkaFailures.IsTransient(exception));
                if (message.IsDead)
                {
                    LogMessageDead(exception, message.Id, message.EventType, message.Attempts);
                    continue;
                }

                LogPublishFailed(exception, message.Id, message.EventType, message.Attempts);
                failed = true;
                break;
            }
        }

        if (pending.Count > 0)
        {
            await db.SaveChangesAsync(CancellationToken.None);
        }

        await transaction.CommitAsync(CancellationToken.None);
        return new OutboxRelayResult(published, failed);
    }

    private static Task<bool> TryLockRelayAsync(CampaignsDbContext db, CancellationToken cancellationToken) =>
        db.Database
            .SqlQuery<bool>($"SELECT pg_try_advisory_xact_lock(hashtext({RelayLockName})) AS \"Value\"")
            .SingleAsync(cancellationToken);

    private TimeSpan DelayAfter(OutboxRelayResult relay, RetryBackoff backoff, TimeSpan idleDelay)
    {
        if (relay.Failed)
        {
            return backoff.NextDelay();
        }

        backoff.Reset();
        return relay.Published == _options.OutboxBatchSize ? TimeSpan.Zero : idleDelay;
    }

    private async Task<bool> EnsureTopicAsync(CancellationToken stoppingToken)
    {
        var backoff = RetryBackoff.Default();
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await topicProvisioner.EnsureCampaignsTopicAsync();
                return true;
            }
            catch (Exception exception)
            {
                var delay = backoff.NextDelay();
                LogTopicSetupFailed(exception, delay);
                if (!await Pause.ForAsync(delay, timeProvider, stoppingToken))
                {
                    return false;
                }
            }
        }

        return false;
    }

    [LoggerMessage(EventId = 2001, Level = LogLevel.Warning, Message = "Outbox relay failed, retrying in {Delay}")]
    private partial void LogRelayFailed(Exception exception, TimeSpan delay);

    [LoggerMessage(EventId = 2002, Level = LogLevel.Warning, Message = "Publishing outbox message {MessageId} ({EventType}) failed, attempt {Attempts}")]
    private partial void LogPublishFailed(Exception exception, Guid messageId, string eventType, int attempts);

    [LoggerMessage(EventId = 2004, Level = LogLevel.Error, Message = "Outbox message {MessageId} ({EventType}) failed {Attempts} times and is marked dead")]
    private partial void LogMessageDead(Exception exception, Guid messageId, string eventType, int attempts);

    [LoggerMessage(EventId = 2003, Level = LogLevel.Warning, Message = "Creating the campaigns topic failed, retrying in {Delay}")]
    private partial void LogTopicSetupFailed(Exception exception, TimeSpan delay);
}
