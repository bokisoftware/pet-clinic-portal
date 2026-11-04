using System.Diagnostics;
using Confluent.Kafka;
using Microsoft.Extensions.Options;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;
using PetPortal.BuildingBlocks.Infrastructure.Hosting;
using PetPortal.BuildingBlocks.Infrastructure.Telemetry;

namespace PetPortal.BuildingBlocks.Infrastructure.Messaging;

public sealed partial class KafkaConsumerWorker(
    IServiceScopeFactory scopeFactory,
    IOptions<KafkaOptions> options,
    MessagingTopology topology,
    ServiceDiagnostics diagnostics,
    TimeProvider timeProvider,
    ILogger<KafkaConsumerWorker> logger) : BackgroundService
{
    private static readonly TimeSpan ConsumeErrorPause = TimeSpan.FromSeconds(1);

    private readonly KafkaClientLog _consumeErrors = new(logger, timeProvider);

    private readonly string _subscribedTopics = string.Join(", ", topology.ConsumedTopics);

    protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
        Task.Factory.StartNew(
            () => RunAsync(stoppingToken),
            stoppingToken,
            TaskCreationOptions.LongRunning,
            TaskScheduler.Default).Unwrap();

    private async Task RunAsync(CancellationToken stoppingToken)
    {
        var backoff = RetryBackoff.Default();
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await ConsumeAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }
            catch (Exception exception)
            {
                var delay = backoff.NextDelay();
                LogConsumerRestarting(exception, delay);
                if (!await Pause.ForAsync(delay, timeProvider, stoppingToken))
                {
                    return;
                }
            }
        }
    }

    private async Task ConsumeAsync(CancellationToken stoppingToken)
    {
        var clientLog = new KafkaClientLog(logger, timeProvider);
        using var consumer = new ConsumerBuilder<Ignore, byte[]>(KafkaClientConfigs.Consumer(options.Value))
            .SetErrorHandler((_, error) => clientLog.OnError(error))
            .SetLogHandler((_, message) => clientLog.OnLog(message))
            .Build();
        consumer.Subscribe(topology.ConsumedTopics);
        LogSubscribed(_subscribedTopics);
        try
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                var result = await TryConsumeAsync(consumer, stoppingToken);
                if (result?.Message is null)
                {
                    continue;
                }

                await ProcessUntilDoneAsync(result, stoppingToken);
                consumer.StoreOffset(result);
            }
        }
        finally
        {
            CloseQuietly(consumer);
        }
    }

    private async Task<ConsumeResult<Ignore, byte[]>?> TryConsumeAsync(
        IConsumer<Ignore, byte[]> consumer,
        CancellationToken stoppingToken)
    {
        try
        {
            return consumer.Consume(stoppingToken);
        }
        catch (ConsumeException exception) when (!exception.Error.IsFatal)
        {
            if (_consumeErrors.ShouldLog(exception.Error.Code))
            {
                LogConsumeError(exception.Error.Code, exception.Error.Reason);
            }

            await Pause.ForAsync(ConsumeErrorPause, timeProvider, stoppingToken);
            return null;
        }
    }

    private async Task ProcessUntilDoneAsync(ConsumeResult<Ignore, byte[]> result, CancellationToken stoppingToken)
    {
        using var activity = KafkaTraceContext.StartConsume(diagnostics.ActivitySource, result.Topic, result.Partition.Value, result.Offset.Value, result.Message.Headers);
        var backoff = RetryBackoff.Default();
        while (true)
        {
            try
            {
                var envelope = CloudEventParser.ParseEnvelope(result.Message.Value);
                await using var scope = scopeFactory.CreateAsyncScope();
                var processor = scope.ServiceProvider.GetRequiredService<IIntegrationEventProcessor>();
                var outcome = await processor.ProcessAsync(envelope, stoppingToken);
                activity?.SetTag("cloudevents.event_type", envelope.Type);
                activity?.SetTag("cloudevents.event_id", envelope.Id.ToString());
                LogProcessed(envelope.Type, envelope.Id, outcome, result.TopicPartitionOffset);
                return;
            }
            catch (MalformedEventException exception)
            {
                activity?.SetStatus(ActivityStatusCode.Error, exception.Message);
                LogMalformedSkipped(exception, result.TopicPartitionOffset);
                return;
            }
            catch (Exception exception) when (exception is not OperationCanceledException || !stoppingToken.IsCancellationRequested)
            {
                var delay = backoff.NextDelay();
                activity?.AddException(exception);
                LogProcessingRetry(exception, result.TopicPartitionOffset, delay);
                if (!await Pause.ForAsync(delay, timeProvider, stoppingToken))
                {
                    stoppingToken.ThrowIfCancellationRequested();
                }
            }
        }
    }

    private void CloseQuietly(IConsumer<Ignore, byte[]> consumer)
    {
        try
        {
            consumer.Close();
        }
        catch (KafkaException exception)
        {
            LogCloseFailed(exception);
        }
    }

    [LoggerMessage(EventId = 1001, Level = LogLevel.Information, Message = "Kafka consumer subscribed to {Topics}")]
    private partial void LogSubscribed(string topics);

    [LoggerMessage(EventId = 1002, Level = LogLevel.Debug, Message = "Event {EventType} {EventId} {Outcome} at {Position}")]
    private partial void LogProcessed(string eventType, Guid eventId, EventProcessingOutcome outcome, TopicPartitionOffset position);

    [LoggerMessage(EventId = 1003, Level = LogLevel.Warning, Message = "Skipping malformed message at {Position}")]
    private partial void LogMalformedSkipped(Exception exception, TopicPartitionOffset position);

    [LoggerMessage(EventId = 1004, Level = LogLevel.Error, Message = "Processing message at {Position} failed, retrying in {Delay}")]
    private partial void LogProcessingRetry(Exception exception, TopicPartitionOffset position, TimeSpan delay);

    [LoggerMessage(EventId = 1005, Level = LogLevel.Warning, Message = "Kafka consumer stopped, restarting in {Delay}")]
    private partial void LogConsumerRestarting(Exception exception, TimeSpan delay);

    [LoggerMessage(EventId = 1006, Level = LogLevel.Warning, Message = "Kafka consumer error {Code}: {Reason}")]
    private partial void LogConsumeError(ErrorCode code, string reason);

    [LoggerMessage(EventId = 1008, Level = LogLevel.Warning, Message = "Closing the Kafka consumer failed")]
    private partial void LogCloseFailed(Exception exception);
}
