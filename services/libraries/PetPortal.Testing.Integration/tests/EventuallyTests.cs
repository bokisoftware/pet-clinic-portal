namespace PetPortal.Testing.Integration.Tests;

public sealed class EventuallyTests
{
    [Fact]
    public async Task A_condition_that_turns_true_ends_the_wait()
    {
        var calls = 0;

        await Eventually.TrueAsync(() => Task.FromResult(++calls == 3));

        calls.ShouldBe(3);
    }

    [Fact]
    public async Task A_condition_that_never_turns_true_times_out()
    {
        await Should.ThrowAsync<TimeoutException>(() => Eventually.TrueAsync(() => Task.FromResult(false), TimeSpan.FromMilliseconds(300)));
    }

    [Fact]
    public async Task A_probe_returns_its_first_value()
    {
        var calls = 0;

        var value = await Eventually.ValueAsync(() => Task.FromResult(++calls < 2 ? null : "found"));

        value.ShouldBe("found");
    }
}
