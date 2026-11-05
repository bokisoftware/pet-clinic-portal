using Billing.Application.Invoices;
using Billing.Application.Persistence;
using Billing.Infrastructure.Hosting;
using Billing.Infrastructure.Messaging;
using Billing.Infrastructure.Persistence;
using Billing.Infrastructure.Persistence.Repositories;
using Billing.Infrastructure.Telemetry;
using PetPortal.Hosting;
using PetPortal.Messaging.Kafka;

namespace Billing.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddBillingInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddServiceDatabase<BillingDbContext>(configuration, BillingDbContext.ConnectionStringName, BillingDiagnostics.Instance);
        services.AddScoped<IBillingStore, EfBillingStore>();
        services.AddScoped<IInvoiceQueries, InvoiceQueries>();

        services.AddKafkaMessaging<BillingDbContext>(
            configuration,
            BillingMessaging.Topology,
            BillingDiagnostics.ServiceName);

        services.AddHostedService<InvoiceSchedulerWorker>();

        return services;
    }
}
