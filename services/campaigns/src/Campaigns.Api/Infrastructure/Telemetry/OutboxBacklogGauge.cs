using System.Diagnostics.Metrics;
using Campaigns.Api.Infrastructure.Persistence;

namespace Campaigns.Api.Infrastructure.Telemetry;

public sealed partial class OutboxBacklogGauge
{
    public const string InstrumentName = "campaigns.outbox.backlog";

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<OutboxBacklogGauge> _logger;

    public OutboxBacklogGauge(IMeterFactory meterFactory, IServiceScopeFactory scopeFactory, ILogger<OutboxBacklogGauge> logger)
    {
        ArgumentNullException.ThrowIfNull(meterFactory);
        _scopeFactory = scopeFactory;
        _logger = logger;
        meterFactory.Create(CampaignsTelemetry.SourceName).CreateObservableGauge(
            InstrumentName,
            Observe,
            unit: "{message}",
            description: "Outbox messages not yet published to Kafka");
    }

    public long? CountPending()
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<CampaignsDbContext>();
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
