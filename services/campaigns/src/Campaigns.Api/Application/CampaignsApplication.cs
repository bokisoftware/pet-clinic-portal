using Campaigns.Api.Application.Access;
using Campaigns.Api.Application.Campaigns;
using Campaigns.Api.Application.Handlers;
using Campaigns.Api.Application.Mail;
using Campaigns.Api.Application.Mailbox;
using Campaigns.Api.Application.Tracking;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Campaigns.Api.Application;

public static class CampaignsApplication
{
    public static IServiceCollection AddCampaignsApplication(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);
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
            .Validate(options => IsWebUrl(options.PublicBaseUrl), "Campaigns:PublicBaseUrl (PUBLIC_BASE_URL) must be an absolute http or https URL.")
            .Validate(options => IsWebUrl(options.ApiBaseUrl), "Campaigns:ApiBaseUrl must be an absolute http or https URL.")
            .Validate(options => options.DemoCampaignLimit > 0, "Campaigns:DemoCampaignLimit must be positive.")
            .Validate(options => options.DispatchIntervalSeconds > 0, "Campaigns:DispatchIntervalSeconds must be positive.")
            .Validate(options => options.TransactionalFreshnessDays > 0, "Campaigns:TransactionalFreshnessDays must be positive.")
            .Validate(options => options.FromAddress.Contains('@', StringComparison.Ordinal), "Campaigns:FromAddress must be an email address.")
            .ValidateOnStart();
        services.AddOptions<MailOptions>()
            .Bind(configuration.GetSection(MailOptions.SectionName))
            .Validate(options => !string.IsNullOrWhiteSpace(options.SmtpHost), "Mail:SmtpHost must be set.")
            .Validate(options => options.SmtpPort is > 0 and <= 65535, "Mail:SmtpPort must be a port number.")
            .Validate(options => IsWebUrl(options.MailpitUrl), "Mail:MailpitUrl must be an absolute http or https URL.")
            .Validate(options => options.TimeoutSeconds > 0, "Mail:TimeoutSeconds must be positive.")
            .ValidateOnStart();
        services.TryAddSingleton(TimeProvider.System);
        services.AddSingleton<DispatchSignal>();
        services.AddSingleton<TrackingLinks>();
        services.AddSingleton<CampaignMail>();
        services.AddScoped<CampaignAccess>();
        services.AddScoped<DeliverySender>();
        services.AddScoped<CampaignService>();
        services.AddScoped<CampaignDispatcher>();
        services.AddScoped<TrackingService>();
        services.AddScoped<MailboxService>();
        services.AddScoped<TransactionalMail>();
        services.AddScoped<IntegrationEventProcessor>();
        return services;
    }

    public static bool IsWebUrl(string? value) =>
        Uri.TryCreate(value, UriKind.Absolute, out var uri) && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
}
