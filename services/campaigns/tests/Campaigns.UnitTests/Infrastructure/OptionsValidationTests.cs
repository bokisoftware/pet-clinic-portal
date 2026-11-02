using Campaigns.Api.Application;
using Campaigns.Api.Application.Mail;
using Campaigns.Api.Infrastructure;
using Campaigns.Api.Infrastructure.Kafka;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Campaigns.UnitTests.Infrastructure;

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
            .AddCampaignsApplication(configuration)
            .AddCampaignsInfrastructure(configuration)
            .BuildServiceProvider();
    }

    [Fact]
    public void Defaults_are_valid()
    {
        using var services = Services();

        var campaigns = services.GetRequiredService<IOptions<CampaignsOptions>>().Value;
        campaigns.DemoCampaignLimit.ShouldBe(5);
        campaigns.DispatchIntervalSeconds.ShouldBe(15);
        campaigns.DemoMode.ShouldBeFalse();
        services.GetRequiredService<IOptions<MailOptions>>().Value.SmtpPort.ShouldBe(1025);
        services.GetRequiredService<IOptions<KafkaOptions>>().Value.ConsumerGroupId.ShouldBe("campaigns");
        services.GetRequiredService<TimeProvider>().ShouldBe(TimeProvider.System);
    }

    [Fact]
    public void Public_base_url_and_demo_mode_come_from_the_shared_variables()
    {
        using var services = Services(("PUBLIC_BASE_URL", " https://demo.example "), ("DEMO_MODE", "true"));

        var options = services.GetRequiredService<IOptions<CampaignsOptions>>().Value;
        options.PublicBaseUrl.ShouldBe("https://demo.example");
        options.DemoMode.ShouldBeTrue();
    }

    [Theory]
    [InlineData("Campaigns:PublicBaseUrl", "not a url")]
    [InlineData("Campaigns:ApiBaseUrl", "ftp://api")]
    [InlineData("Campaigns:DemoCampaignLimit", "0")]
    [InlineData("Campaigns:DispatchIntervalSeconds", "0")]
    [InlineData("Campaigns:TransactionalFreshnessDays", "0")]
    [InlineData("Campaigns:FromAddress", "nobody")]
    public void Invalid_campaign_settings_fail(string key, string value)
    {
        using var services = Services((key, value));

        Should.Throw<OptionsValidationException>(() => services.GetRequiredService<IOptions<CampaignsOptions>>().Value)
            .Message.ShouldContain(key);
    }

    [Theory]
    [InlineData("Mail:SmtpHost", " ")]
    [InlineData("Mail:SmtpPort", "0")]
    [InlineData("Mail:MailpitUrl", "mailpit")]
    [InlineData("Mail:TimeoutSeconds", "0")]
    public void Invalid_mail_settings_fail(string key, string value)
    {
        using var services = Services((key, value));

        Should.Throw<OptionsValidationException>(() => services.GetRequiredService<IOptions<MailOptions>>().Value)
            .Message.ShouldContain(key);
    }

    [Theory]
    [InlineData("Kafka:BootstrapServers", " ")]
    [InlineData("Kafka:OutboxBatchSize", "0")]
    [InlineData("Kafka:CampaignsTopicPartitions", "0")]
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
