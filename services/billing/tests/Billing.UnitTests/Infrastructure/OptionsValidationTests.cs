using Billing.Api.Application;
using Billing.Api.Application.Scheduling;
using Billing.Api.Infrastructure;
using Billing.Api.Infrastructure.Kafka;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Billing.UnitTests.Infrastructure;

public sealed class OptionsValidationTests
{
    private static ServiceProvider Services(params (string Key, string Value)[] settings)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(settings
                .Select(setting => KeyValuePair.Create<string, string?>(setting.Key, setting.Value))
                .Append(KeyValuePair.Create<string, string?>("ConnectionStrings:Billing", "Host=db;Database=billing")))
            .Build();
        return new ServiceCollection()
            .AddLogging()
            .AddBillingApplication(configuration)
            .AddBillingInfrastructure(configuration)
            .BuildServiceProvider();
    }

    [Fact]
    public void Defaults_are_valid()
    {
        using var services = Services();

        services.GetRequiredService<IOptions<KafkaOptions>>().Value.OutboxBatchSize.ShouldBe(100);
        services.GetRequiredService<IOptions<BillingOptions>>().Value.AutoIssueAfterHours.ShouldBe(24);
        services.GetRequiredService<TimeProvider>().ShouldBe(TimeProvider.System);
    }

    [Theory]
    [InlineData("Kafka:BootstrapServers", " ")]
    [InlineData("Kafka:OutboxBatchSize", "0")]
    [InlineData("Kafka:OutboxPollMilliseconds", "0")]
    [InlineData("Kafka:BillingTopicPartitions", "0")]
    public void Invalid_kafka_settings_fail(string key, string value)
    {
        using var services = Services((key, value));

        Should.Throw<OptionsValidationException>(() => services.GetRequiredService<IOptions<KafkaOptions>>().Value)
            .Message.ShouldContain(key);
    }

    [Theory]
    [InlineData("Billing:AutoIssueAfterHours", "-1")]
    [InlineData("Billing:SchedulerBatchSize", "0")]
    public void Invalid_billing_settings_fail(string key, string value)
    {
        using var services = Services((key, value));

        Should.Throw<OptionsValidationException>(() => services.GetRequiredService<IOptions<BillingOptions>>().Value)
            .Message.ShouldContain(key);
    }

    [Fact]
    public void A_missing_connection_string_fails_at_registration()
    {
        var configuration = new ConfigurationBuilder().Build();

        Should.Throw<InvalidOperationException>(() => new ServiceCollection().AddBillingInfrastructure(configuration))
            .Message.ShouldContain("ConnectionStrings__Billing");
    }
}
