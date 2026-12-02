using Campaigns.Core.Models;
using Campaigns.Core.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using PetPortal.Messaging.Abstractions.IntegrationEvents;

namespace Campaigns.Core;

public static class DependencyInjection
{
    public static IServiceCollection AddCampaignsApplication(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<CampaignsOptions>()
            .Bind(configuration.GetSection(CampaignsOptions.SectionName))
            .PostConfigure(options =>
            {
                if (configuration[CampaignsOptions.PublicBaseUrlVariable] is { Length: > 0 } publicBaseUrl && !string.IsNullOrWhiteSpace(publicBaseUrl))
                {
                    options.PublicBaseUrl = publicBaseUrl.Trim();
                }

                if (bool.TryParse(configuration[CampaignsOptions.DemoModeVariable], out var demoMode) && demoMode)
                {
                    options.DemoMode = true;
                }
            })
            .Validate(options => CampaignsOptions.IsWebUrl(options.PublicBaseUrl), "Campaigns:PublicBaseUrl (PUBLIC_BASE_URL) must be an absolute http or https URL.")
            .Validate(options => CampaignsOptions.IsWebUrl(options.ApiBaseUrl), "Campaigns:ApiBaseUrl must be an absolute http or https URL.")
            .Validate(options => options.DemoCampaignLimit > 0, "Campaigns:DemoCampaignLimit must be positive.")
            .Validate(options => options.DispatchIntervalSeconds > 0, "Campaigns:DispatchIntervalSeconds must be positive.")
            .Validate(options => options.TransactionalFreshnessDays > 0, "Campaigns:TransactionalFreshnessDays must be positive.")
            .ValidateOnStart();
        services.AddOptions<MailOptions>()
            .Bind(configuration.GetSection(MailOptions.SectionName))
            .Validate(options => !string.IsNullOrWhiteSpace(options.SmtpHost), "Mail:SmtpHost (SMTP_HOST) must be set.")
            .Validate(options => options.SmtpPort is > 0 and <= 65535, "Mail:SmtpPort (SMTP_PORT) must be a port number between 1 and 65535.")
            .Validate(
                options => MailOptions.ParseSecurity(options.SmtpSecurity) is not null,
                "Mail:SmtpSecurity (SMTP_SECURITY) must be one of None, StartTls, SslOnConnect or Auto.")
            .Validate(
                options => options.HasCredentials || string.IsNullOrEmpty(options.SmtpPassword),
                "Mail:SmtpPassword (SMTP_PASSWORD) is set but Mail:SmtpUsername (SMTP_USERNAME) is empty; set both or neither.")
            .Validate(
                options => !options.HasCredentials || !string.IsNullOrEmpty(options.SmtpPassword),
                "Mail:SmtpUsername (SMTP_USERNAME) is set but Mail:SmtpPassword (SMTP_PASSWORD) is empty; set both or neither.")
            .Validate(
                options => MailOptions.IsEmailAddress(options.FromAddress),
                "Mail:FromAddress (MAIL_FROM_ADDRESS) must be a plain email address such as no-reply@example.com.")
            .Validate(options => options.TimeoutSeconds > 0, "Mail:TimeoutSeconds must be positive.")
            .ValidateOnStart();
        services.TryAddSingleton(TimeProvider.System);
        services.AddSingleton<DispatchSignal>();
        services.AddSingleton<TrackingLinks>();
        services.AddSingleton<CampaignMail>();
        services.AddScoped<CampaignAccess>();
        services.AddScoped<DeliverySender>();
        services.AddScoped<CampaignReader>();
        services.AddScoped<CampaignService>();
        services.AddScoped<AudiencePreviewService>();
        services.AddScoped<DemoCampaignAllowance>();
        services.AddScoped<CampaignSendService>();
        services.AddScoped<CampaignTestSendService>();
        services.AddScoped<CampaignStatsService>();
        services.AddScoped<CampaignDispatcher>();
        services.AddScoped<TrackingService>();
        services.AddScoped<TransactionalMail>();
        services.AddScoped<IntegrationEventProcessor>();
        services.AddScoped<IIntegrationEventProcessor>(provider => provider.GetRequiredService<IntegrationEventProcessor>());
        services.AddScoped<DemoSeeder>();
        return services;
    }
}
