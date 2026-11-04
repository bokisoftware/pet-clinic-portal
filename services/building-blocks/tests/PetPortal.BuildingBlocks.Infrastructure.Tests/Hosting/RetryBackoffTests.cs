using Microsoft.Extensions.Time.Testing;
using PetPortal.BuildingBlocks.Infrastructure.Hosting;

namespace PetPortal.BuildingBlocks.Infrastructure.Tests.Hosting;

public sealed class RetryBackoffTests
{
    [Fact]
    public void Delay_doubles_up_to_the_maximum_and_resets()
    {
        var backoff = new RetryBackoff(TimeSpan.FromSeconds(1), TimeSpan.FromSeconds(5));

        var delays = Enumerable.Range(0, 5).Select(_ => backoff.NextDelay().TotalSeconds).ToList();
        backoff.Reset();

        delays.ShouldBe([1, 2, 4, 5, 5]);
        backoff.NextDelay().ShouldBe(TimeSpan.FromSeconds(1));
    }

    [Fact]
    public async Task Pause_reports_cancellation_instead_of_throwing()
    {
        using var cancellation = new CancellationTokenSource();
        await cancellation.CancelAsync();

        (await Pause.ForAsync(TimeSpan.FromHours(1), new FakeTimeProvider(), cancellation.Token)).ShouldBeFalse();
    }

    [Fact]
    public async Task Pause_completes_when_the_time_has_passed()
    {
        var clock = new FakeTimeProvider();
        var pause = Pause.ForAsync(TimeSpan.FromSeconds(5), clock, CancellationToken.None);

        clock.Advance(TimeSpan.FromSeconds(5));

        (await pause).ShouldBeTrue();
    }
}
