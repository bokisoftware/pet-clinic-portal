using System.Collections.Concurrent;
using System.Text;
using System.Text.Json;
using Billing.Contracts.Invoices.Events;
using Confluent.Kafka;

namespace Billing.Api.IntegrationTests.Support;

public sealed class BillingTopicListener : IDisposable
{
    private readonly ConcurrentQueue<(JsonElement CloudEvent, string? Traceparent)> _received = new();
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

    public async Task<JsonElement> WaitForAsync(Guid invoiceId, string eventType) =>
        (await WaitForMessageAsync(invoiceId, eventType)).CloudEvent;

    public async Task<(JsonElement CloudEvent, string? Traceparent)> WaitForMessageAsync(Guid invoiceId, string eventType)
    {
        (JsonElement CloudEvent, string? Traceparent) found = default;
        await Eventually.TrueAsync(() =>
        {
            found = _received.FirstOrDefault(message =>
                message.CloudEvent.GetProperty("subject").GetString() == invoiceId.ToString()
                && message.CloudEvent.GetProperty("type").GetString() == eventType);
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

    private void Listen(ConsumerConfig config, CancellationToken stop)
    {
        using var consumer = new ConsumerBuilder<string, string>(config).Build();
        consumer.Subscribe(InvoiceEvents.Topic);
        while (!stop.IsCancellationRequested)
        {
            try
            {
                var result = consumer.Consume(stop);
                using var document = JsonDocument.Parse(result.Message.Value);
                var traceparent = result.Message.Headers.TryGetLastBytes("traceparent", out var bytes) ? Encoding.UTF8.GetString(bytes) : null;
                _received.Enqueue((document.RootElement.Clone(), traceparent));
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
