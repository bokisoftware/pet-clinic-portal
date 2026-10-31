using System.Collections.Concurrent;
using System.Text.Json;
using Billing.Api.Application.Events;
using Confluent.Kafka;

namespace Billing.IntegrationTests.Support;

public sealed class BillingTopicListener : IDisposable
{
    private readonly ConcurrentQueue<JsonElement> _received = new();
    private readonly CancellationTokenSource _stop = new();
    private readonly Task _loop;

    public BillingTopicListener(string bootstrapServers)
    {
        var config = new ConsumerConfig
        {
            BootstrapServers = bootstrapServers,
            GroupId = $"billing-tests-{Guid.NewGuid():N}",
            AutoOffsetReset = AutoOffsetReset.Earliest,
            TopicMetadataRefreshIntervalMs = 1000,
        };
        _loop = Task.Run(() => Listen(config, _stop.Token));
    }

    public async Task<JsonElement> WaitForAsync(Guid invoiceId, string eventType)
    {
        JsonElement? found = null;
        await Eventually.TrueAsync(() =>
        {
            found = _received.FirstOrDefault(cloudEvent =>
                cloudEvent.GetProperty("subject").GetString() == invoiceId.ToString()
                && cloudEvent.GetProperty("type").GetString() == eventType);
            return Task.FromResult(found.Value.ValueKind != JsonValueKind.Undefined);
        });
        return found!.Value;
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

    private void Listen(ConsumerConfig config, CancellationToken stop)
    {
        using var consumer = new ConsumerBuilder<string, string>(config).Build();
        consumer.Subscribe(EventTopics.Billing);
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
