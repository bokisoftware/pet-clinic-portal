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
    public void A_demo_plan_path_that_cannot_be_read_fails()
    {
        var missing = Path.Combine(Path.GetTempPath(), $"missing-{Guid.NewGuid():N}.json");
        using var services = Services(("Billing:DemoPlanPath", missing));

        Should.Throw<OptionsValidationException>(() => services.GetRequiredService<IOptions<BillingOptions>>().Value)
            .Message.ShouldContain("Billing:DemoPlanPath");
    }

    [Fact]
    public void The_demo_plan_is_loaded_from_the_configured_path()
    {
        var path = Path.Combine(Path.GetTempPath(), $"demo-billing-{Guid.NewGuid():N}.json");
        var kept = Guid.NewGuid();
        File.WriteAllText(path, $$"""{"unpaidAppointmentIds": ["{{kept}}"]}""");
        try
        {
            using var services = Services(("Billing:DemoPlanPath", path));

            services.GetRequiredService<DemoPaymentPlan>().UnpaidAppointmentIds.ShouldBe([kept]);
        }
        finally
        {
            File.Delete(path);
        }
    }

    [Fact]
    public void Without_a_demo_plan_path_the_plan_is_empty()
    {
        using var services = Services();

        services.GetRequiredService<DemoPaymentPlan>().UnpaidAppointmentIds.ShouldBeEmpty();
    }

    [Fact]
    public void A_missing_connection_string_fails_at_registration()
    {
        var configuration = new ConfigurationBuilder().Build();

        Should.Throw<InvalidOperationException>(() => new ServiceCollection().AddBillingInfrastructure(configuration))
            .Message.ShouldContain("ConnectionStrings__Billing");
    }
}
