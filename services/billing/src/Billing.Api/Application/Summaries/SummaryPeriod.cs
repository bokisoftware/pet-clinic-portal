using Billing.Api.Domain;

namespace Billing.Api.Application.Summaries;

public sealed record SummaryPeriod(DateOnly From, DateOnly To)
{
    public const int DefaultMonths = 12;

    public DateTimeOffset EarliestInstant => new(From.AddDays(-1).ToDateTime(TimeOnly.MinValue), TimeSpan.Zero);

    public DateTimeOffset LatestInstant => new(To.AddDays(2).ToDateTime(TimeOnly.MinValue), TimeSpan.Zero);

    public static SummaryPeriod Resolve(DateOnly? from, DateOnly? to, DateTimeOffset now)
    {
        var resolvedTo = to ?? DateOnly.FromDateTime(now.UtcDateTime);
        var resolvedFrom = from ?? new DateOnly(resolvedTo.Year, resolvedTo.Month, 1).AddMonths(1 - DefaultMonths);
        if (resolvedFrom > resolvedTo)
        {
            throw new DomainValidationException("from", "'from' must not be after 'to'.");
        }

        return new SummaryPeriod(resolvedFrom, resolvedTo);
    }

    public bool Contains(DateOnly? day) => day is { } value && value >= From && value <= To;
}
