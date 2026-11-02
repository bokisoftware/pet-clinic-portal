using Campaigns.Api.Application.Directory;
using Campaigns.Api.Application.Events;
using Confluent.Kafka;
using Confluent.Kafka.Admin;
using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Containers;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Testcontainers.Kafka;
using Testcontainers.PostgreSql;

namespace Campaigns.IntegrationTests.Support;

public sealed class CampaignsServiceFixture : IAsyncLifetime, IDisposable
{
    public const string JwtSecret = "integration-test-secret-for-campaigns-tokens";
    public const string PublicBaseUrl = "http://portal.test";
    public const int SmtpPort = 1025;
    public const int MailpitHttpPort = 8025;

    private readonly PostgreSqlContainer _postgres = new PostgreSqlBuilder("postgres:17-alpine")
        .WithUsername("pet_portal")
        .WithPassword("pet_portal")
        .Build();

    private readonly KafkaContainer _kafka = new KafkaBuilder("confluentinc/cp-kafka:7.9.2").Build();

    private readonly IContainer _mailpit = new ContainerBuilder("axllent/mailpit:v1.27")
        .WithPortBinding(SmtpPort, true)
        .WithPortBinding(MailpitHttpPort, true)
        .WithWaitStrategy(Wait.ForUnixContainer().UntilHttpRequestIsSucceeded(request => request.ForPort(MailpitHttpPort).ForPath("/livez")))
        .Build();

    private CampaignsApiFactory? _factory;

    public CampaignsApiFactory Factory => _factory ?? throw new InvalidOperationException("The fixture is not started.");

    public FakePortalDirectory Directory { get; } = new();

    public string KafkaBootstrapServers => _kafka.GetBootstrapAddress();

    public string MailpitUrl => $"http://{_mailpit.Hostname}:{_mailpit.GetMappedPublicPort(MailpitHttpPort)}/";

    public EventProducer Events { get; private set; } = null!;

    public CampaignsTopicListener CampaignsTopic { get; private set; } = null!;

    public HttpClient MailpitHttp { get; private set; } = null!;

    public MailpitInbox Inbox { get; private set; } = null!;

    public string ConnectionStringFor(string database) =>
        new NpgsqlConnectionStringBuilder(_postgres.GetConnectionString()) { Database = database }.ConnectionString;

    public async Task InitializeAsync()
    {
        await Task.WhenAll(_postgres.StartAsync(), _kafka.StartAsync(), _mailpit.StartAsync());
        await CreateTopicsAsync();

        _factory = new CampaignsApiFactory(
            new Dictionary<string, string?>
            {
                ["ConnectionStrings:Campaigns"] = ConnectionStringFor("campaigns"),
                ["Kafka:BootstrapServers"] = KafkaBootstrapServers,
                ["Kafka:OutboxPollMilliseconds"] = "200",
                ["JWT_SECRET"] = JwtSecret,
                ["PUBLIC_BASE_URL"] = PublicBaseUrl,
                ["DEMO_MODE"] = "true",
                ["Campaigns:DispatchIntervalSeconds"] = "1",
                ["Mail:SmtpHost"] = _mailpit.Hostname,
                ["Mail:SmtpPort"] = _mailpit.GetMappedPublicPort(SmtpPort).ToString(System.Globalization.CultureInfo.InvariantCulture),
                ["Mail:MailpitUrl"] = MailpitUrl,
            },
            Directory);
        Events = new EventProducer(KafkaBootstrapServers);
        CampaignsTopic = new CampaignsTopicListener(KafkaBootstrapServers);
        MailpitHttp = new HttpClient { BaseAddress = new Uri(MailpitUrl) };
        Inbox = new MailpitInbox(MailpitHttp);
        _ = _factory.Server;
    }

    public async Task DisposeAsync()
    {
        CampaignsTopic?.Dispose();
        Events?.Dispose();
        MailpitHttp?.Dispose();
        if (_factory is not null)
        {
            await _factory.DisposeAsync();
        }

        await Task.WhenAll(_postgres.DisposeAsync().AsTask(), _kafka.DisposeAsync().AsTask(), _mailpit.DisposeAsync().AsTask());
    }

    public void Dispose() => _factory?.Dispose();

    private async Task CreateTopicsAsync()
    {
        using var admin = new AdminClientBuilder(new AdminClientConfig { BootstrapServers = KafkaBootstrapServers }).Build();
        await admin.CreateTopicsAsync(
            EventTopics.Consumed.Select(topic => new TopicSpecification { Name = topic, NumPartitions = 3, ReplicationFactor = 1 }));
    }
}

public sealed class CampaignsApiFactory(IReadOnlyDictionary<string, string?> settings, IPortalDirectory directory) : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        foreach (var (key, value) in settings)
        {
            builder.UseSetting(key, value);
        }

        builder.UseEnvironment("Testing");
        builder.ConfigureTestServices(services => services.AddSingleton(directory));
    }
}

[CollectionDefinition(Name)]
public sealed class CampaignsServiceGroup : ICollectionFixture<CampaignsServiceFixture>
{
    public const string Name = "campaigns service";
}
