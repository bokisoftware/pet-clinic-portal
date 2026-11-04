namespace PetPortal.BuildingBlocks.Infrastructure.Hosting;

public sealed class RetryBackoff
{
    public static readonly TimeSpan DefaultInitialDelay = TimeSpan.FromSeconds(1);
    public static readonly TimeSpan DefaultMaximumDelay = TimeSpan.FromSeconds(30);

    private readonly TimeSpan _initialDelay;
    private readonly TimeSpan _maximumDelay;
    private TimeSpan _nextDelay;

    public RetryBackoff(TimeSpan initialDelay, TimeSpan maximumDelay)
    {
        _initialDelay = initialDelay;
        _maximumDelay = maximumDelay;
        _nextDelay = initialDelay;
    }

    public static RetryBackoff Default() => new(DefaultInitialDelay, DefaultMaximumDelay);

    public TimeSpan NextDelay()
    {
        var delay = _nextDelay;
        _nextDelay = TimeSpan.FromTicks(Math.Min(_nextDelay.Ticks * 2, _maximumDelay.Ticks));
        return delay;
    }

    public void Reset() => _nextDelay = _initialDelay;
}
