using Billing.Application.IntegrationEvents;
using Billing.Contracts.Invoices.Events;
using Confluent.Kafka;
using Confluent.Kafka.Admin;
using Npgsql;
using Testcontainers.Kafka;
using Testcontainers.PostgreSql;

namespace Billing.Api.IntegrationTests.Support;

public sealed class BillingServiceFixture : IAsyncLifetime, IDisposable
{
    public const string JwtSecret = "integration-test-secret-for-billing-tokens";

    private readonly PostgreSqlContainer _postgres = new PostgreSqlBuilder("postgres:17-alpine")
        .WithUsername("pet_portal")
        .WithPassword("pet_portal")
        .Build();

    private readonly KafkaContainer _kafka = new KafkaBuilder("confluentinc/cp-kafka:7.9.2").Build();

    private BillingApiFactory? _factory;

    public BillingApiFactory Factory => _factory ?? throw new InvalidOperationException("The fixture is not started.");

    public string KafkaBootstrapServers => _kafka.GetBootstrapAddress();

    public CloudEventProducer Events { get; private set; } = null!;

    public string ConnectionStringFor(string database) =>
        new NpgsqlConnectionStringBuilder(_postgres.GetConnectionString()) { Database = database }.ConnectionString;

    public TopicListener BillingTopic { get; private set; } = null!;

    public async Task InitializeAsync()
    {
        await Task.WhenAll(_postgres.StartAsync(), _kafka.StartAsync());
        await CreateTopicsAsync();

        var billingConnection = ConnectionStringFor("billing");
        _factory = new BillingApiFactory(new Dictionary<string, string?>
        {
            ["ConnectionStrings:Billing"] = billingConnection,
            ["Kafka:BootstrapServers"] = KafkaBootstrapServers,
            ["Kafka:OutboxPollMilliseconds"] = "200",
            ["JWT_SECRET"] = JwtSecret,
            ["Billing:AutoIssueAfterHours"] = "24",
            ["Billing:AutoIssueGraceMinutes"] = "0",
            ["Billing:SchedulerIntervalSeconds"] = "1",
        });
        Events = new CloudEventProducer(KafkaBootstrapServers);
        BillingTopic = new TopicListener(KafkaBootstrapServers, InvoiceEvents.Topic);
        _ = _factory.Server;
    }

    public async Task DisposeAsync()
    {
        BillingTopic?.Dispose();
        Events?.Dispose();
        if (_factory is not null)
        {
            await _factory.DisposeAsync();
        }

        await Task.WhenAll(_postgres.DisposeAsync().AsTask(), _kafka.DisposeAsync().AsTask());
    }

    public void Dispose() => _factory?.Dispose();

    private async Task CreateTopicsAsync()
    {
        using var admin = new AdminClientBuilder(new AdminClientConfig { BootstrapServers = KafkaBootstrapServers }).Build();
        await admin.CreateTopicsAsync(
            EventTopics.Consumed.Select(topic => new TopicSpecification { Name = topic, NumPartitions = 3, ReplicationFactor = 1 }));
    }
}
