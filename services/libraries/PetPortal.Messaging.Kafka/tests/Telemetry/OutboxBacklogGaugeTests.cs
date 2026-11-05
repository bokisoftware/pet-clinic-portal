using Microsoft.Extensions.DependencyInjection;
using PetPortal.Messaging.Kafka.Telemetry;
using PetPortal.Messaging.Kafka.Tests.Support;

namespace PetPortal.Messaging.Kafka.Tests.Telemetry;

public sealed class OutboxBacklogGaugeTests
{
    [Fact]
    public void The_backlog_is_unknown_while_the_database_cannot_be_read()
    {
        var services = new ServiceCollection()
            .AddLogging()
            .AddMetrics()
            .AddSingleton(TestDiagnostics.Instance)
            .AddSingleton<OutboxBacklogGauge<TestMessagingDbContext>>();
        using var provider = services.BuildServiceProvider();

        provider.GetRequiredService<OutboxBacklogGauge<TestMessagingDbContext>>().CountPending().ShouldBeNull();
    }
}
