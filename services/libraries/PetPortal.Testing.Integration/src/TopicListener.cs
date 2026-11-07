using System.Collections.Concurrent;
using System.Text;
using System.Text.Json;
using Confluent.Kafka;

namespace PetPortal.Testing.Integration;

public sealed class TopicListener : IDisposable
{
    private readonly ConcurrentQueue<ReceivedEvent> _received = new();
    private readonly CancellationTokenSource _stop = new();
    private readonly Task _loop;

    public TopicListener(string bootstrapServers, string topic)
    {
        var config = new ConsumerConfig
        {
            BootstrapServers = bootstrapServers,
            GroupId = $"tests-{topic}-{Guid.NewGuid():N}",
            AutoOffsetReset = AutoOffsetReset.Earliest,
            TopicMetadataRefreshIntervalMs = 1000,
        };
        _loop = Task.Run(() => Listen(config, topic, _stop.Token));
    }

    public IReadOnlyList<ReceivedEvent> Received(Func<ReceivedEvent, bool> matches) => _received.Where(matches).ToList();

    public async Task<ReceivedEvent> WaitForAsync(Func<ReceivedEvent, bool> matches)
    {
        ReceivedEvent found = default;
        await Eventually.TrueAsync(() =>
        {
            found = _received.FirstOrDefault(matches);
            return Task.FromResult(found.CloudEvent.ValueKind != JsonValueKind.Undefined);
        });
        return found;
    }

    public void Dispose()
    {
        _stop.Cancel();
        try
        {
            _loop.Wait(TimeSpan.FromSeconds(10));
        }
        catch (AggregateException)
        {
        }

        _stop.Dispose();
    }

    private void Listen(ConsumerConfig config, string topic, CancellationToken stop)
    {
        using var consumer = new ConsumerBuilder<string, string>(config).Build();
        consumer.Subscribe(topic);
        while (!stop.IsCancellationRequested)
        {
            try
            {
                var result = consumer.Consume(stop);
                using var document = JsonDocument.Parse(result.Message.Value);
                var traceparent = result.Message.Headers.TryGetLastBytes(ReceivedEvent.TraceparentHeader, out var bytes)
                    ? Encoding.UTF8.GetString(bytes)
                    : null;
                _received.Enqueue(new ReceivedEvent(document.RootElement.Clone(), traceparent));
            }
            catch (ConsumeException)
            {
                Thread.Sleep(200);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }

        consumer.Close();
    }
}
