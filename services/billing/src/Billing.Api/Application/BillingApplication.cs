using Billing.Api.Application.Handlers;
using Billing.Api.Application.Invoices;
using Billing.Api.Application.PriceLists;
using Billing.Api.Application.Scheduling;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Billing.Api.Application;

public static class BillingApplication
{
    public static IServiceCollection AddBillingApplication(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<BillingOptions>()
            .Bind(configuration.GetSection(BillingOptions.SectionName))
            .Validate(options => options.AutoIssueAfterHours >= 0, "Billing:AutoIssueAfterHours must be zero or more.")
            .Validate(options => options.AutoIssueGraceMinutes >= 0, "Billing:AutoIssueGraceMinutes must be zero or more.")
            .Validate(options => options.AutoPayIssuedOlderThanDays is null or >= 0, "Billing:AutoPayIssuedOlderThanDays must be zero or more.")
            .Validate(options => options.SchedulerBatchSize > 0, "Billing:SchedulerBatchSize must be positive.")
            .ValidateOnStart();
        services.TryAddSingleton(TimeProvider.System);
        services.AddScoped<PriceListProvisioner>();
        services.AddScoped<AppointmentBillingHandler>();
        services.AddScoped<RecordBillingHandler>();
        services.AddScoped<IntegrationEventProcessor>();
        services.AddScoped<InvoiceCommandService>();
        services.AddScoped<PriceListService>();
        services.AddScoped<InvoiceScheduler>();
        return services;
    }
}
