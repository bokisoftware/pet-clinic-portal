using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using PetPortal.BuildingBlocks.Infrastructure.Messaging;

namespace Campaigns.Infrastructure.Tests;

public sealed class OptionsValidationTests
{
    private static ServiceProvider Services(params (string Key, string Value)[] settings)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(settings
                .Select(setting => KeyValuePair.Create<string, string?>(setting.Key, setting.Value))
                .Append(KeyValuePair.Create<string, string?>("ConnectionStrings:Campaigns", "Host=db;Database=campaigns"))
                .Append(KeyValuePair.Create<string, string?>("JWT_SECRET", "unit-test-secret-unit-test-secret")))
            .Build();
        return new ServiceCollection()
            .AddLogging()
            .AddCampaignsInfrastructure(configuration)
            .BuildServiceProvider();
    }

    [Fact]
    public void Defaults_are_valid()
    {
        using var services = Services();

        services.GetRequiredService<IOptions<KafkaOptions>>().Value.ConsumerGroupId.ShouldBe("campaigns");
    }

    [Theory]
    [InlineData("Kafka:BootstrapServers", " ")]
    [InlineData("Kafka:OutboxBatchSize", "0")]
    [InlineData("Kafka:TopicPartitions", "0")]
    public void Invalid_kafka_settings_fail(string key, string value)
    {
        using var services = Services((key, value));

        Should.Throw<OptionsValidationException>(() => services.GetRequiredService<IOptions<KafkaOptions>>().Value)
            .Message.ShouldContain(key);
    }

    [Fact]
    public void A_missing_connection_string_fails_at_registration()
    {
        var configuration = new ConfigurationBuilder().Build();

        Should.Throw<InvalidOperationException>(() => new ServiceCollection().AddCampaignsInfrastructure(configuration))
            .Message.ShouldContain("ConnectionStrings__Campaigns");
    }

}
