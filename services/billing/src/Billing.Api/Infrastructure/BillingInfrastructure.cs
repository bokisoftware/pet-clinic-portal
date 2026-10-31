using Billing.Api.Application.Persistence;
using Billing.Api.Infrastructure.Health;
using Billing.Api.Infrastructure.Hosting;
using Billing.Api.Infrastructure.Kafka;
using Billing.Api.Infrastructure.Persistence;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace Billing.Api.Infrastructure;

public static class BillingInfrastructure
{
    public static IServiceCollection AddBillingInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString(BillingDatabase.ConnectionStringName);
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                $"Set ConnectionStrings__{BillingDatabase.ConnectionStringName} to the billing database connection string.");
        }

        services.AddDbContext<BillingDbContext>(options => BillingDatabase.Configure(options, connectionString));
        services.AddScoped<IBillingStore, EfBillingStore>();
        services.AddScoped<InvoiceQueries>();

        services.AddOptions<KafkaOptions>().Bind(configuration.GetSection(KafkaOptions.SectionName));
        services.AddSingleton<KafkaTopicProvisioner>();
        services.AddSingleton<IOutboxPublisher, KafkaOutboxPublisher>();

        services.AddHostedService<DatabaseMigrator>();
        services.AddHostedService<KafkaConsumerWorker>();
        services.AddHostedService<OutboxRelayWorker>();
        services.AddHostedService<InvoiceSchedulerWorker>();

        services.AddSingleton<KafkaHealthCheck>();
        services.AddHealthChecks()
            .AddCheck<DatabaseHealthCheck>("database", HealthStatus.Unhealthy)
            .AddCheck<KafkaHealthCheck>("kafka", HealthStatus.Degraded);
        return services;
    }
}
