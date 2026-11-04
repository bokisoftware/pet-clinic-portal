using System.Collections.Concurrent;
using System.Text.Json;
using Campaigns.Contracts.Campaigns.Events;
using Confluent.Kafka;

namespace Campaigns.Api.IntegrationTests.Support;

public sealed class CampaignsTopicListener : IDisposable
{
    private readonly ConcurrentQueue<JsonElement> _received = new();
    private readonly CancellationTokenSource _stop = new();
    private readonly Task _loop;

    public CampaignsTopicListener(string bootstrapServers)
    {
        var config = new ConsumerConfig
        {
            BootstrapServers = bootstrapServers,
            GroupId = $"campaigns-tests-{Guid.NewGuid():N}",
            AutoOffsetReset = AutoOffsetReset.Earliest,
            TopicMetadataRefreshIntervalMs = 1000,
        };
        _loop = Task.Run(() => Listen(config, _stop.Token));
    }

    public async Task<JsonElement> WaitForAsync(string eventType, Func<JsonElement, bool> matches)
    {
        JsonElement found = default;
        await Eventually.TrueAsync(() =>
        {
            found = _received.FirstOrDefault(message => message.GetProperty("type").GetString() == eventType && matches(message.GetProperty("data")));
            return Task.FromResult(found.ValueKind != JsonValueKind.Undefined);
        });
        return found;
    }

    public IReadOnlyList<JsonElement> Received(string eventType, Func<JsonElement, bool> matches) =>
        _received.Where(message => message.GetProperty("type").GetString() == eventType && matches(message.GetProperty("data"))).ToList();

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

    private void Listen(ConsumerConfig config, CancellationToken stop)
    {
        using var consumer = new ConsumerBuilder<string, string>(config).Build();
        consumer.Subscribe(CampaignEvents.Topic);
        while (!stop.IsCancellationRequested)
        {
            try
            {
                var result = consumer.Consume(stop);
                using var document = JsonDocument.Parse(result.Message.Value);
                _received.Enqueue(document.RootElement.Clone());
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
