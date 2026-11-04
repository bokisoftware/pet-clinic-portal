using Confluent.Kafka;
using PetPortal.BuildingBlocks.Application.Outbox;
using PetPortal.BuildingBlocks.Infrastructure.Messaging;

namespace PetPortal.BuildingBlocks.Infrastructure.Tests.Messaging;

public sealed class OutboxDeadLetterTests
{
    private static readonly DateTimeOffset FailedAt = new(2026, 11, 1, 12, 0, 0, TimeSpan.Zero);

    private static OutboxMessage Message() =>
        new(Guid.NewGuid(), "petportal.test", "key", "petportal.test.happened.v1", "{}", FailedAt);

    [Fact]
    public void A_message_is_dead_after_the_attempt_limit()
    {
        var message = Message();
        for (var attempt = 1; attempt < OutboxMessage.DeadAfterAttempts; attempt++)
        {
            message.RecordFailure("broken", FailedAt);
            message.IsDead.ShouldBeFalse();
        }

        message.RecordFailure(new string('e', OutboxMessage.MaxErrorLength + 10), FailedAt);

        message.IsDead.ShouldBeTrue();
        message.DeadAt.ShouldBe(FailedAt);
        message.Attempts.ShouldBe(OutboxMessage.DeadAfterAttempts);
        message.LastError!.Length.ShouldBe(OutboxMessage.MaxErrorLength);
    }

    [Fact]
    public void Transient_broker_failures_never_mark_a_message_dead()
    {
        var message = Message();
        for (var attempt = 0; attempt < OutboxMessage.DeadAfterAttempts * 2; attempt++)
        {
            message.RecordFailure("broker down", FailedAt, transient: true);
        }

        message.IsDead.ShouldBeFalse();
        message.Attempts.ShouldBe(OutboxMessage.DeadAfterAttempts * 2);
    }

    [Theory]
    [InlineData(ErrorCode.Local_MsgTimedOut, true)]
    [InlineData(ErrorCode.Local_AllBrokersDown, true)]
    [InlineData(ErrorCode.NotEnoughReplicas, true)]
    [InlineData(ErrorCode.MsgSizeTooLarge, false)]
    [InlineData(ErrorCode.TopicAuthorizationFailed, false)]
    public void Kafka_errors_are_classified(ErrorCode code, bool transient)
    {
        KafkaFailures.IsTransient(new KafkaException(code)).ShouldBe(transient);
    }

    [Fact]
    public void Other_exceptions_are_not_transient()
    {
        KafkaFailures.IsTransient(new InvalidOperationException("poison")).ShouldBeFalse();
        KafkaFailures.IsTransient(new KafkaException(new Error(ErrorCode.Local_Transport, "fatal", true))).ShouldBeFalse();
    }
}
