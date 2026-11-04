using PetPortal.BuildingBlocks.Application.Outbox;
namespace PetPortal.BuildingBlocks.Application.Tests.Outbox;

public sealed class OutboxMessageTests
{
    private static OutboxMessage Message() =>
        new(Guid.NewGuid(), "petportal.test", "key", "petportal.test.happened.v1", "{}", DateTimeOffset.UnixEpoch);

    [Fact]
    public void Publishing_marks_the_message_published()
    {
        var message = Message();

        message.MarkPublished(DateTimeOffset.UnixEpoch.AddMinutes(1));

        message.PublishedAt.ShouldBe(DateTimeOffset.UnixEpoch.AddMinutes(1));
        message.IsDead.ShouldBeFalse();
    }

    [Fact]
    public void Repeated_failures_mark_the_message_dead_but_transient_ones_never_do()
    {
        var transient = Message();
        var failing = Message();

        for (var attempt = 1; attempt <= OutboxMessage.DeadAfterAttempts; attempt++)
        {
            failing.IsDead.ShouldBeFalse();
            failing.RecordFailure("too large", DateTimeOffset.UnixEpoch, transient: false);
            transient.RecordFailure("broker down", DateTimeOffset.UnixEpoch, transient: true);
        }

        failing.IsDead.ShouldBeTrue();
        failing.Attempts.ShouldBe(OutboxMessage.DeadAfterAttempts);
        transient.RecordFailure("broker down", DateTimeOffset.UnixEpoch, transient: true);
        transient.IsDead.ShouldBeFalse();
    }
}
