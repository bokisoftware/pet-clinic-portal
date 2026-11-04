using System.Collections.Concurrent;
using System.Diagnostics.Metrics;
using Billing.Api.IntegrationTests.Support;
using Billing.Contracts.Invoices.Events;
using Billing.Infrastructure.Messaging;
using Billing.Infrastructure.Persistence;
using Billing.Infrastructure.Telemetry;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using PetPortal.BuildingBlocks.Application.Outbox;
using PetPortal.BuildingBlocks.Infrastructure.Messaging;
using PetPortal.BuildingBlocks.Infrastructure.Persistence;
using PetPortal.BuildingBlocks.Infrastructure.Telemetry;

namespace Billing.Api.IntegrationTests;

[Collection(BillingServiceGroup.Name)]
public sealed class OutboxRelayConcurrencyTests(BillingServiceFixture fixture)
{
    private const int MessageCount = 60;
    private const int BatchSize = 7;

    [Fact]
    public async Task Two_relays_running_at_once_publish_every_message_exactly_once()
    {
        await using var services = await IsolatedDatabaseAsync();
        await AddPendingMessagesAsync(services, MessageCount);
        var publisher = new SlowRecordingPublisher();
        var first = Relay(services, publisher);
        var second = Relay(services, publisher);
        var gauge = new OutboxBacklogGauge<BillingDbContext>(
            services.GetRequiredService<IMeterFactory>(),
            BillingDiagnostics.Instance,
            services.GetRequiredService<IServiceScopeFactory>(),
            NullLogger<OutboxBacklogGauge<BillingDbContext>>.Instance);
        gauge.CountPending().ShouldBe(MessageCount);
        ObserveBacklog().ShouldBe(MessageCount);

        var results = await Task.WhenAll(DrainAsync(first), DrainAsync(second));

        publisher.Published.Count.ShouldBe(MessageCount);
        publisher.Published.Distinct().Count().ShouldBe(MessageCount);
        results.Sum(result => result.Published).ShouldBe(MessageCount);
        results.Sum(result => result.LockedOut).ShouldBeGreaterThan(0);
        gauge.CountPending().ShouldBe(0);
        ObserveBacklog().ShouldBe(0);
    }

    [Fact]
    public async Task A_row_that_keeps_failing_is_marked_dead_and_later_rows_still_publish()
    {
        await using var services = await IsolatedDatabaseAsync();
        var poisonId = (await AddPendingMessagesAsync(services, 1)).Single();
        var laterIds = await AddPendingMessagesAsync(services, 3);
        var publisher = new SlowRecordingPublisher(poisonId);
        var relay = Relay(services, publisher);

        var results = new List<OutboxRelayResult>();
        for (var attempt = 1; attempt <= OutboxMessage.DeadAfterAttempts; attempt++)
        {
            results.Add(await relay.RelayBatchAsync(CancellationToken.None));
        }

        var afterDead = await relay.RelayBatchAsync(CancellationToken.None);

        results.Take(OutboxMessage.DeadAfterAttempts - 1).ShouldAllBe(result => result.Failed && result.Published == 0);
        results[^1].ShouldBe(new OutboxRelayResult(laterIds.Count, false));
        afterDead.ShouldBe(new OutboxRelayResult(0, false));
        publisher.Published.ShouldBe(laterIds, ignoreOrder: true);
        publisher.PoisonAttempts.ShouldBe(OutboxMessage.DeadAfterAttempts);

        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<BillingDbContext>();
        var dead = await db.OutboxMessages.SingleAsync(message => message.Id == poisonId);
        dead.DeadAt.ShouldNotBeNull();
        dead.PublishedAt.ShouldBeNull();
        dead.Attempts.ShouldBe(OutboxMessage.DeadAfterAttempts);
        dead.LastError.ShouldBe("poison");
        (await db.OutboxMessages.CountAsync(message => message.PublishedAt != null)).ShouldBe(laterIds.Count);
        new OutboxBacklogGauge<BillingDbContext>(
            services.GetRequiredService<IMeterFactory>(),
            BillingDiagnostics.Instance,
            services.GetRequiredService<IServiceScopeFactory>(),
            NullLogger<OutboxBacklogGauge<BillingDbContext>>.Instance).CountPending().ShouldBe(0);
    }

    private static long? ObserveBacklog()
    {
        long? observed = null;
        using var listener = new MeterListener
        {
            InstrumentPublished = (instrument, meterListener) =>
            {
                if (instrument.Meter.Name == BillingDiagnostics.SourceName && instrument.Name == BillingDiagnostics.Instance.OutboxBacklogInstrument)
                {
                    meterListener.EnableMeasurementEvents(instrument);
                }
            },
        };
        listener.SetMeasurementEventCallback<long>((_, value, _, _) => observed = value);
        listener.Start();
        listener.RecordObservableInstruments();
        return observed;
    }

    private static async Task<(int Published, int LockedOut)> DrainAsync(OutboxRelayWorker<BillingDbContext> relay)
    {
        var published = 0;
        var lockedOut = 0;
        var deadline = DateTimeOffset.UtcNow + Eventually.DefaultTimeout;
        while (DateTimeOffset.UtcNow < deadline)
        {
            var result = await relay.RelayBatchAsync(CancellationToken.None);
            published += result.Published;
            if (result.LockedByOther)
            {
                lockedOut++;
                await Task.Delay(5);
                continue;
            }

            if (result.Published == 0)
            {
                return (published, lockedOut);
            }
        }

        throw new TimeoutException("The relays did not drain the outbox in time.");
    }

    private static OutboxRelayWorker<BillingDbContext> Relay(ServiceProvider services, IOutboxPublisher publisher)
    {
        var options = Options.Create(new KafkaOptions { OutboxBatchSize = BatchSize });
        return new OutboxRelayWorker<BillingDbContext>(
            services.GetRequiredService<IServiceScopeFactory>(),
            publisher,
            new KafkaTopicProvisioner(options, BillingMessaging.Topology, NullLogger<KafkaTopicProvisioner>.Instance, TimeProvider.System),
            BillingMessaging.Topology,
            options,
            TimeProvider.System,
            NullLogger<OutboxRelayWorker<BillingDbContext>>.Instance);
    }

    private async Task<ServiceProvider> IsolatedDatabaseAsync()
    {
        var connectionString = fixture.ConnectionStringFor($"billing_relay_{Guid.NewGuid():N}");
        var services = new ServiceCollection()
            .AddLogging()
            .AddMetrics()
            .AddDbContext<BillingDbContext>(options => PostgresDatabase.Configure(options, connectionString))
            .BuildServiceProvider();
        await using var scope = services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<BillingDbContext>().Database.MigrateAsync();
        return services;
    }

    private static async Task<List<Guid>> AddPendingMessagesAsync(ServiceProvider services, int count)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<BillingDbContext>();
        var ids = Enumerable.Range(0, count).Select(_ => Guid.NewGuid()).ToList();
        foreach (var id in ids)
        {
            db.OutboxMessages.Add(new OutboxMessage(id, InvoiceEvents.Topic, id.ToString(), InvoiceEvents.Issued, "{}", DateTimeOffset.UtcNow));
        }

        await db.SaveChangesAsync();
        return ids;
    }

    private sealed class SlowRecordingPublisher(Guid? poisonId = null) : IOutboxPublisher
    {
        private int _poisonAttempts;

        public ConcurrentQueue<Guid> Published { get; } = new();

        public int PoisonAttempts => _poisonAttempts;

        public async Task PublishAsync(OutboxMessage message, CancellationToken cancellationToken)
        {
            await Task.Delay(3, cancellationToken);
            if (message.Id == poisonId)
            {
                Interlocked.Increment(ref _poisonAttempts);
                throw new InvalidOperationException("poison");
            }

            Published.Enqueue(message.Id);
        }
    }
}
