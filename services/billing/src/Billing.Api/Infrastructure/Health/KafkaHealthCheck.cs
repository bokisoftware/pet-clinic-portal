using Billing.Api.Infrastructure.Kafka;
using Confluent.Kafka;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Options;

namespace Billing.Api.Infrastructure.Health;

public sealed class KafkaHealthCheck(
    IOptions<KafkaOptions> options,
    ILogger<KafkaHealthCheck> logger,
    TimeProvider timeProvider) : IHealthCheck, IDisposable
{
    private static readonly TimeSpan MetadataTimeout = TimeSpan.FromSeconds(3);

    private readonly Lazy<IAdminClient> _admin = new(() =>
    {
        var clientLog = new KafkaClientLog(logger, timeProvider);
        return new AdminClientBuilder(KafkaClientConfigs.Admin(options.Value))
            .SetErrorHandler((_, error) => clientLog.OnError(error))
            .SetLogHandler((_, message) => clientLog.OnLog(message))
            .Build();
    });

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        try
        {
            var metadata = await Task.Run(() => _admin.Value.GetMetadata(MetadataTimeout), cancellationToken);
            return metadata.Brokers.Count > 0
                ? HealthCheckResult.Healthy($"{metadata.Brokers.Count} broker(s) reachable")
                : new HealthCheckResult(context.Registration.FailureStatus, "No Kafka broker reachable");
        }
        catch (KafkaException exception)
        {
            return new HealthCheckResult(context.Registration.FailureStatus, "Kafka not reachable", exception);
        }
    }

    public void Dispose()
    {
        if (_admin.IsValueCreated)
        {
            _admin.Value.Dispose();
        }
    }
}
