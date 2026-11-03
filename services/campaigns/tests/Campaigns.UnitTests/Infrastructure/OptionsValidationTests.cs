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
        var mail = services.GetRequiredService<IOptions<MailOptions>>().Value;
        mail.SmtpHost.ShouldBe("mailpit");
        mail.SmtpPort.ShouldBe(1025);
        mail.Security.ShouldBe(SmtpSecurityMode.None);
        mail.HasCredentials.ShouldBeFalse();
        mail.FromAddress.ShouldBe("no-reply@petportal.local");
        mail.SenderName.ShouldBeNull();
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
    public void Invalid_campaign_settings_fail(string key, string value)
    {
        using var services = Services((key, value));

        Should.Throw<OptionsValidationException>(() => services.GetRequiredService<IOptions<CampaignsOptions>>().Value)
            .Message.ShouldContain(key);
    }

    [Fact]
    public void A_provider_over_smtp_binds_from_the_mail_settings()
    {
        using var services = Services(
            ("Mail:SmtpHost", "smtp.postmarkapp.com"),
            ("Mail:SmtpPort", "587"),
            ("Mail:SmtpSecurity", "starttls"),
            ("Mail:SmtpUsername", "server-token"),
            ("Mail:SmtpPassword", "server-token"),
            ("Mail:FromAddress", "news@clinic.example"),
            ("Mail:FromName", " Clinic news "));

        var mail = services.GetRequiredService<IOptions<MailOptions>>().Value;
        mail.SmtpHost.ShouldBe("smtp.postmarkapp.com");
        mail.SmtpPort.ShouldBe(587);
        mail.Security.ShouldBe(SmtpSecurityMode.StartTls);
        mail.HasCredentials.ShouldBeTrue();
        mail.SmtpUsername.ShouldBe("server-token");
        mail.SmtpPassword.ShouldBe("server-token");
        mail.FromAddress.ShouldBe("news@clinic.example");
        mail.SenderName.ShouldBe("Clinic news");
    }

    [Theory]
    [InlineData("None", SmtpSecurityMode.None)]
    [InlineData("StartTls", SmtpSecurityMode.StartTls)]
    [InlineData("sslonconnect", SmtpSecurityMode.SslOnConnect)]
    [InlineData(" Auto ", SmtpSecurityMode.Auto)]
    public void Every_security_setting_is_accepted(string value, SmtpSecurityMode expected)
    {
        using var services = Services(("Mail:SmtpSecurity", value));

        services.GetRequiredService<IOptions<MailOptions>>().Value.Security.ShouldBe(expected);
    }

    [Fact]
    public void Empty_credentials_and_sender_name_from_compose_mean_none()
    {
        using var services = Services(("Mail:SmtpUsername", string.Empty), ("Mail:SmtpPassword", string.Empty), ("Mail:FromName", string.Empty));

        var mail = services.GetRequiredService<IOptions<MailOptions>>().Value;
        mail.HasCredentials.ShouldBeFalse();
        mail.SenderName.ShouldBeNull();
    }

    [Theory]
    [InlineData("Mail:SmtpHost", " ", "Mail:SmtpHost (SMTP_HOST)")]
    [InlineData("Mail:SmtpPort", "0", "Mail:SmtpPort (SMTP_PORT)")]
    [InlineData("Mail:SmtpPort", "65536", "Mail:SmtpPort (SMTP_PORT)")]
    [InlineData("Mail:SmtpSecurity", "Tls", "Mail:SmtpSecurity (SMTP_SECURITY) must be one of None, StartTls, SslOnConnect or Auto")]
    [InlineData("Mail:SmtpSecurity", "2", "Mail:SmtpSecurity (SMTP_SECURITY)")]
    [InlineData("Mail:SmtpSecurity", "", "Mail:SmtpSecurity (SMTP_SECURITY)")]
    [InlineData("Mail:SmtpPassword", "secret", "SMTP_PASSWORD) is set but Mail:SmtpUsername (SMTP_USERNAME) is empty")]
    [InlineData("Mail:SmtpUsername", "user", "SMTP_USERNAME) is set but Mail:SmtpPassword (SMTP_PASSWORD) is empty")]
    [InlineData("Mail:FromAddress", "nobody", "Mail:FromAddress (MAIL_FROM_ADDRESS)")]
    [InlineData("Mail:FromAddress", "Clinic <news@clinic.example>", "Mail:FromAddress (MAIL_FROM_ADDRESS)")]
    [InlineData("Mail:TimeoutSeconds", "0", "Mail:TimeoutSeconds")]
    public void Invalid_mail_settings_fail_with_the_variable_to_fix(string key, string value, string message)
    {
        using var services = Services((key, value));

        Should.Throw<OptionsValidationException>(() => services.GetRequiredService<IOptions<MailOptions>>().Value)
            .Message.ShouldContain(message);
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
