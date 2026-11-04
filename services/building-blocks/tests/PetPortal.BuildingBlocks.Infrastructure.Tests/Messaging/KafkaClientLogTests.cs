using Confluent.Kafka;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Time.Testing;
using PetPortal.BuildingBlocks.Infrastructure.Messaging;

namespace PetPortal.BuildingBlocks.Infrastructure.Tests.Messaging;

public sealed class KafkaClientLogTests
{
    [Fact]
    public void Repeated_errors_are_logged_once_per_interval()
    {
        var clock = new FakeTimeProvider();
        var log = new KafkaClientLog(NullLogger.Instance, clock);

        log.ShouldLog(ErrorCode.Local_Resolve).ShouldBeTrue();
        log.ShouldLog(ErrorCode.Local_Resolve).ShouldBeFalse();
        log.ShouldLog(ErrorCode.Local_AllBrokersDown).ShouldBeTrue();
        log.ShouldLog(ErrorCode.Local_AllBrokersDown).ShouldBeFalse();

        clock.Advance(KafkaClientLog.RepeatInterval);

        log.ShouldLog(ErrorCode.Local_AllBrokersDown).ShouldBeTrue();
    }

    [Fact]
    public void Client_messages_and_errors_go_to_the_logger()
    {
        var log = new KafkaClientLog(NullLogger.Instance, new FakeTimeProvider());

        Should.NotThrow(() =>
        {
            log.OnLog(new LogMessage("billing", SyslogLevel.Error, "FAIL", "down"));
            log.OnError(new Error(ErrorCode.Local_Transport, "down"));
        });
    }
}
