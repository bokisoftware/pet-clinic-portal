using System.Text.Json;
using Confluent.Kafka;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;

namespace Campaigns.Api.IntegrationTests.Support;

public sealed class EventProducer(string bootstrapServers) : IDisposable
{
    private readonly IProducer<string, string> _producer =
        new ProducerBuilder<string, string>(new ProducerConfig { BootstrapServers = bootstrapServers, Acks = Acks.All }).Build();

    public async Task<Guid> PublishAsync(string topic, string type, string subject, DateTimeOffset time, object data, Guid? eventId = null)
    {
        var id = eventId ?? Guid.NewGuid();
        var envelope = new
        {
            specversion = "1.0",
            id,
            source = "/petportal/api",
            type,
            time,
            subject,
            datacontenttype = "application/json",
            data,
        };
        await _producer.ProduceAsync(topic, new Message<string, string> { Key = subject, Value = JsonSerializer.Serialize(envelope, EventJson.Options) });
        return id;
    }

    public async Task RawAsync(string topic, string key, string value) =>
        await _producer.ProduceAsync(topic, new Message<string, string> { Key = key, Value = value });

    public void Dispose()
    {
        _producer.Flush(TimeSpan.FromSeconds(5));
        _producer.Dispose();
    }
}
