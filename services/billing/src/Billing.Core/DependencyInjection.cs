using Billing.Core.Models;
using Billing.Core.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using PetPortal.Messaging.Abstractions.IntegrationEvents;

namespace Billing.Core;

public static class DependencyInjection
{
    public static IServiceCollection AddBillingApplication(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<BillingOptions>()
            .Bind(configuration.GetSection(BillingOptions.SectionName))
            .Validate(options => options.AutoIssueAfterHours >= 0, "Billing:AutoIssueAfterHours must be zero or more.")
            .Validate(options => options.AutoIssueGraceMinutes >= 0, "Billing:AutoIssueGraceMinutes must be zero or more.")
            .Validate(options => options.AutoPayIssuedOlderThanDays is null or >= 0, "Billing:AutoPayIssuedOlderThanDays must be zero or more.")
            .Validate(options => options.SchedulerBatchSize > 0, "Billing:SchedulerBatchSize must be positive.")
            .Validate(
                options => DemoPaymentPlan.CanLoad(options.DemoPlanPath),
                "Billing:DemoPlanPath must name a readable JSON file with an unpaidAppointmentIds array of ids.")
            .ValidateOnStart();
        services.TryAddSingleton(TimeProvider.System);
        services.AddScoped<PriceListProvisioner>();
        services.AddScoped<AppointmentBillingHandler>();
        services.AddScoped<RecordBillingHandler>();
        services.AddScoped<RecordRemovalHandler>();
        services.AddScoped<IntegrationEventProcessor>();
        services.AddScoped<IIntegrationEventProcessor>(provider => provider.GetRequiredService<IntegrationEventProcessor>());
        services.AddScoped<InvoiceCommandService>();
        services.AddScoped<InvoiceReadService>();
        services.AddScoped<RevenueSummaryService>();
        services.AddScoped<PriceListService>();
        services.AddSingleton(provider => DemoPaymentPlan.Load(provider.GetRequiredService<IOptions<BillingOptions>>().Value.DemoPlanPath));
        services.AddScoped<InvoiceScheduler>();
        return services;
    }
}
