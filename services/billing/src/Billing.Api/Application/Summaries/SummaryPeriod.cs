namespace Billing.Api.Application.Summaries;

public sealed record SummaryPeriod(DateOnly From, DateOnly To)
{
    public const int DefaultMonths = 12;

    public DateTimeOffset StartsAt => new(From.ToDateTime(TimeOnly.MinValue), TimeSpan.Zero);

    public DateTimeOffset EndsBefore => new(To.AddDays(1).ToDateTime(TimeOnly.MinValue), TimeSpan.Zero);

    public static SummaryPeriod Resolve(DateOnly? from, DateOnly? to, DateTimeOffset now)
    {
        var resolvedTo = to ?? DateOnly.FromDateTime(now.UtcDateTime);
        var resolvedFrom = from ?? new DateOnly(resolvedTo.Year, resolvedTo.Month, 1).AddMonths(1 - DefaultMonths);
        if (resolvedFrom > resolvedTo)
        {
            throw new Domain.DomainValidationException("from", "'from' must not be after 'to'.");
        }

        return new SummaryPeriod(resolvedFrom, resolvedTo);
    }

    public bool Contains(DateTimeOffset? moment) => moment is { } value && value >= StartsAt && value < EndsBefore;
}
