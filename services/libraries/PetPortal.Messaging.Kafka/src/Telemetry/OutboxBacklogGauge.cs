using System.Diagnostics.Metrics;
using Microsoft.EntityFrameworkCore;
using PetPortal.Hosting.Telemetry;
using PetPortal.Messaging.Kafka.Persistence;

namespace PetPortal.Messaging.Kafka.Telemetry;

public sealed partial class OutboxBacklogGauge<TDbContext>
    where TDbContext : DbContext, IMessagingDbContext
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<OutboxBacklogGauge<TDbContext>> _logger;

    public OutboxBacklogGauge(
        IMeterFactory meterFactory,
        ServiceDiagnostics diagnostics,
        IServiceScopeFactory scopeFactory,
        ILogger<OutboxBacklogGauge<TDbContext>> logger)
    {
        ArgumentNullException.ThrowIfNull(meterFactory);
        ArgumentNullException.ThrowIfNull(diagnostics);
        _scopeFactory = scopeFactory;
        _logger = logger;
        meterFactory.Create(diagnostics.SourceName).CreateObservableGauge(
            diagnostics.OutboxBacklogInstrument,
            Observe,
            unit: "{message}",
            description: "Outbox messages not yet published to Kafka");
    }

    public long? CountPending()
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<TDbContext>();
            return db.OutboxMessages.LongCount(message => message.PublishedAt == null && message.DeadAt == null);
        }
        catch (Exception exception) when (exception is System.Data.Common.DbException or InvalidOperationException or TimeoutException)
        {
            LogCountFailed(exception);
            return null;
        }
    }

    private IEnumerable<Measurement<long>> Observe() =>
        CountPending() is { } pending ? [new Measurement<long>(pending)] : [];

    [LoggerMessage(EventId = 6001, Level = LogLevel.Debug, Message = "Counting the outbox backlog failed")]
    private partial void LogCountFailed(Exception exception);
}
